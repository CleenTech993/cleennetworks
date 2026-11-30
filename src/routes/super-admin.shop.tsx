import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import {
  ArrowUpRight,
  Boxes,
  Check,
  CircleAlert,
  ClipboardList,
  FileText,
  Link as LinkIcon,
  LoaderCircle,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  ShoppingBag,
  Truck,
  UploadCloud,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard-shell";
import { ShopOrderTrackingTimeline, ShopProductThumbnail } from "@/components/shop-order-tracking";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  formatShippingDestination,
  formatShopKes,
  SHOP_CATEGORY_LABELS,
  SHOP_DELIVERY_METHODS,
  SHOP_ORDER_STATUS_LABELS,
} from "@/lib/device-shop-catalog";
import {
  addPlatformShopOrderEvent,
  getSuperAdminDeviceShop,
  getSuperAdminDeviceShopRfqFile,
  saveSuperAdminDeviceShopRfq,
  savePlatformShopProduct,
  confirmSuperAdminDeviceShopOrderAvailability,
  retrySuperAdminDeviceShopPayment,
  updatePlatformShopOrder,
  uploadPlatformShopProductImage,
} from "@/lib/device-shop.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/super-admin/shop")({ component: SuperAdminDeviceShop });

type ShopData = Awaited<ReturnType<typeof getSuperAdminDeviceShop>>;
type Product = ShopData["products"][number];
type Order = ShopData["orders"][number];
type Rfq = ShopData["rfqs"][number];
type ProductFormState = {
  id?: string;
  sku: string;
  category: string;
  name: string;
  description: string;
  imageUrl: string;
  priceKes: string;
  stockOnHand: string;
  active: boolean;
};

const EMPTY_FORM: ProductFormState = {
  sku: "",
  category: "router",
  name: "",
  description: "",
  imageUrl: "",
  priceKes: "",
  stockOnHand: "0",
  active: true,
};
const CATEGORY_LABELS: Record<string, string> = {
  ...SHOP_CATEGORY_LABELS,
  router: "Router",
  ont: "ONT",
  access_point: "Wi-Fi access point",
  switch: "Network switch",
};
const STATUS_LABELS = SHOP_ORDER_STATUS_LABELS;
const DELIVERY_LABELS = Object.fromEntries(
  SHOP_DELIVERY_METHODS.map((method) => [method.value, method.label]),
);
const money = formatShopKes;

type OrderShippingDraft = {
  courierName: string;
  trackingReference: string;
  estimatedDeliveryAt: string;
  adminNote: string;
  eventTitle: string;
  eventDetail: string;
};

function SuperAdminDeviceShop() {
  const queryClient = useQueryClient();
  const [section, setSection] = useState<"catalog" | "orders" | "rfqs">("catalog");
  const [form, setForm] = useState<ProductFormState | null>(null);
  const [orderDrafts, setOrderDrafts] = useState<Record<string, Partial<OrderShippingDraft>>>({});
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["super-admin-device-shop"],
    queryFn: () => getSuperAdminDeviceShop(),
    refetchInterval: 30_000,
  });
  const saveProduct = useMutation({
    mutationFn: (values: ProductFormState) =>
      savePlatformShopProduct({
        data: {
          ...(values.id ? { id: values.id } : {}),
          sku: values.sku,
          category: values.category as
            "router" | "ont" | "access_point" | "switch" | "cable" | "other",
          name: values.name,
          description: values.description,
          imageUrl: values.imageUrl.trim() || null,
          priceKes: Number(values.priceKes),
          stockOnHand: Number(values.stockOnHand),
          active: values.active,
        },
      }),
    onSuccess: async () => {
      toast.success("Product saved to the platform shop.");
      setForm(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["super-admin-device-shop"] }),
        queryClient.invalidateQueries({ queryKey: ["public-device-shop-catalog"] }),
      ]);
    },
    onError: (cause) =>
      toast.error(cause instanceof Error ? cause.message : "Could not save product."),
  });
  const updateOrder = useMutation({
    mutationFn: (input: {
      orderId: string;
      status: "paid" | "processing" | "shipped" | "delivered" | "cancelled";
      courierName?: string;
      trackingReference?: string;
      estimatedDeliveryAt?: string;
      adminNote?: string;
    }) => updatePlatformShopOrder({ data: input }),
    onSuccess: async () => {
      toast.success("Order status updated.");
      await queryClient.invalidateQueries({ queryKey: ["super-admin-device-shop"] });
    },
    onError: (cause) =>
      toast.error(cause instanceof Error ? cause.message : "Could not update order."),
  });
  const postOrderEvent = useMutation({
    mutationFn: (input: {
      orderId: string;
      title: string;
      detail: string;
      courierName?: string;
      trackingReference?: string;
      estimatedDeliveryAt?: string;
    }) => addPlatformShopOrderEvent({ data: input }),
    onSuccess: async (_res, variables) => {
      toast.success("Tracking update posted.");
      setOrderDrafts((current) => ({
        ...current,
        [variables.orderId]: { ...current[variables.orderId], eventTitle: "", eventDetail: "" },
      }));
      await queryClient.invalidateQueries({ queryKey: ["super-admin-device-shop"] });
    },
    onError: (cause) =>
      toast.error(cause instanceof Error ? cause.message : "Could not post tracking update."),
  });
  const saveRfq = useMutation({
    mutationFn: (input: Parameters<typeof saveSuperAdminDeviceShopRfq>[0]["data"]) =>
      saveSuperAdminDeviceShopRfq({ data: input }),
    onSuccess: async (result, variables) => {
      if (variables.status === "sent_to_customer" && !result.emailSent) {
        toast.error("Quote was saved, but the customer email could not be delivered.");
      } else if (variables.status === "sent_to_customer") {
        toast.success("Quotation emailed to the customer.");
      } else {
        toast.success("Quotation request updated.");
      }
      await queryClient.invalidateQueries({ queryKey: ["super-admin-device-shop"] });
    },
    onError: (cause) =>
      toast.error(cause instanceof Error ? cause.message : "Could not update quotation request."),
  });
  const confirmAvailability = useMutation({
    mutationFn: (orderId: string) =>
      confirmSuperAdminDeviceShopOrderAvailability({ data: { orderId } }),
    onSuccess: async (result) => {
      toast.success(`Availability confirmed for ${result.orderNumber}.`);
      await queryClient.invalidateQueries({ queryKey: ["super-admin-device-shop"] });
    },
    onError: (cause) =>
      toast.error(cause instanceof Error ? cause.message : "Could not confirm availability."),
  });
  const retryPayment = useMutation({
    mutationFn: (orderId: string) => retrySuperAdminDeviceShopPayment({ data: { orderId } }),
    onSuccess: async () => {
      toast.success("M-Pesa prompt sent.");
      await queryClient.invalidateQueries({ queryKey: ["super-admin-device-shop"] });
    },
    onError: (cause) =>
      toast.error(cause instanceof Error ? cause.message : "Could not retry payment."),
  });
  const downloadRfqFile = async (rfqId: string) => {
    const fileWindow = window.open("about:blank", "_blank");
    if (!fileWindow) {
      toast.error("Allow pop-ups to open the private BOQ attachment.");
      return;
    }
    fileWindow.opener = null;
    try {
      const { url } = await getSuperAdminDeviceShopRfqFile({ data: { rfqId } });
      fileWindow.location.replace(url);
    } catch (cause) {
      fileWindow.close();
      toast.error(cause instanceof Error ? cause.message : "Could not open the BOQ file.");
    }
  };

  const startEditing = (product?: Product) => {
    setForm(
      product
        ? {
            id: product.id,
            sku: product.sku,
            category: product.category,
            name: product.name,
            description: product.description,
            imageUrl: product.image_url ?? "",
            priceKes: String(product.price_kes),
            stockOnHand: String(product.stock_on_hand),
            active: product.active,
          }
        : { ...EMPTY_FORM },
    );
    setSection("catalog");
  };
  const submitProduct = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (form) saveProduct.mutate(form);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform device shop"
        description="Manage the platform-owned equipment catalogue, public and tenant orders, and customer quotations."
        action={
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
        }
      />

      <section className="overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:p-7">
        <div className="grid gap-5 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <Badge variant="secondary" className="mb-3 gap-1.5">
              <ShoppingBag className="h-3.5 w-3.5" />
              Platform-owned storefront
            </Badge>
            <h1 className="text-2xl font-semibold tracking-tight">Equip the ISP network.</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Sell equipment to public customers and tenant administrators, collect payment through
              platform Buy Goods STK, then manage delivery from the order desk.
            </p>
          </div>
          <Link
            to="/super-admin/payments"
            className="inline-flex items-center gap-2 rounded-xl border bg-background px-4 py-3 text-sm font-medium hover:border-primary/40"
          >
            Configure Buy Goods
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border bg-muted/40 p-1">
          <Button
            size="sm"
            variant={section === "catalog" ? "default" : "ghost"}
            onClick={() => setSection("catalog")}
          >
            <Boxes className="mr-2 h-4 w-4" />
            Catalogue
          </Button>
          <Button
            size="sm"
            variant={section === "orders" ? "default" : "ghost"}
            onClick={() => {
              setSection("orders");
              setForm(null);
            }}
          >
            <ClipboardList className="mr-2 h-4 w-4" />
            Orders
            {(data?.orders.filter((order) => !["delivered", "cancelled"].includes(order.status))
              .length ?? 0) > 0 && (
              <span className="ml-2 rounded-full bg-background/20 px-1.5 text-xs">
                {
                  data?.orders.filter((order) => !["delivered", "cancelled"].includes(order.status))
                    .length
                }
              </span>
            )}
          </Button>
          <Button
            size="sm"
            variant={section === "rfqs" ? "default" : "ghost"}
            onClick={() => {
              setSection("rfqs");
              setForm(null);
            }}
          >
            <FileText className="mr-2 h-4 w-4" />
            Quotations
            {(data?.rfqs.filter((rfq) =>
              ["submitted", "under_review", "supplier_sourcing", "quotation_prepared"].includes(
                rfq.status,
              ),
            ).length ?? 0) > 0 && (
              <span className="ml-2 rounded-full bg-background/20 px-1.5 text-xs">
                {
                  data?.rfqs.filter((rfq) =>
                    [
                      "submitted",
                      "under_review",
                      "supplier_sourcing",
                      "quotation_prepared",
                    ].includes(rfq.status),
                  ).length
                }
              </span>
            )}
          </Button>
        </div>
        {section === "catalog" && (
          <Button onClick={() => startEditing()}>
            <Plus className="mr-2 h-4 w-4" />
            Add product
          </Button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
          <p className="font-medium">Shop data could not be loaded.</p>
          <p className="mt-1 text-muted-foreground">{error.message}</p>
          <Button className="mt-3" size="sm" variant="outline" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-48 animate-pulse rounded-2xl border bg-muted/40" />
          ))}
        </div>
      ) : section === "catalog" ? (
        <div className="space-y-5">
          {form && (
            <form onSubmit={submitProduct} className="rounded-2xl border bg-card p-4 sm:p-6">
              <div className="mb-5 flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold">{form.id ? "Edit product" : "Add a product"}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Changes are reflected in the public marketplace and tenant shop.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Close product form"
                  onClick={() => setForm(null)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <label className="space-y-1.5 text-sm">
                  <span className="font-medium">Product name</span>
                  <Input
                    required
                    maxLength={140}
                    value={form.name}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                    placeholder="e.g. Dual-band gigabit router"
                  />
                </label>
                <label className="space-y-1.5 text-sm">
                  <span className="font-medium">SKU</span>
                  <Input
                    required
                    maxLength={48}
                    value={form.sku}
                    onChange={(event) => setForm({ ...form, sku: event.target.value })}
                    placeholder="e.g. ROUTER-001"
                  />
                </label>
                <label className="space-y-1.5 text-sm">
                  <span className="font-medium">Category</span>
                  <select
                    className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
                    value={form.category}
                    onChange={(event) => setForm({ ...form, category: event.target.value })}
                  >
                    {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1.5 text-sm">
                  <span className="font-medium">Price (KES)</span>
                  <Input
                    required
                    type="number"
                    min={1}
                    max={1_000_000}
                    step={1}
                    value={form.priceKes}
                    onChange={(event) => setForm({ ...form, priceKes: event.target.value })}
                    placeholder="0"
                  />
                </label>
                <label className="space-y-1.5 text-sm">
                  <span className="font-medium">Stock on hand</span>
                  <Input
                    required
                    type="number"
                    min={0}
                    max={100_000}
                    step={1}
                    value={form.stockOnHand}
                    onChange={(event) => setForm({ ...form, stockOnHand: event.target.value })}
                  />
                </label>
                <label className="flex items-center gap-2 self-end pb-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(event) => setForm({ ...form, active: event.target.checked })}
                    className="h-4 w-4 accent-primary"
                  />
                  <span className="font-medium">Visible in tenant shop</span>
                </label>
                <label className="space-y-1.5 text-sm sm:col-span-2 xl:col-span-3">
                  <span className="font-medium">Product description</span>
                  <Textarea
                    rows={3}
                    maxLength={1200}
                    value={form.description}
                    onChange={(event) => setForm({ ...form, description: event.target.value })}
                    placeholder="Key specs, compatibility or what's included"
                  />
                </label>
                <div className="sm:col-span-2 xl:col-span-3">
                  <ShopProductImageField
                    value={form.imageUrl}
                    onChange={(imageUrl) => setForm({ ...form, imageUrl })}
                  />
                </div>
              </div>
              <div className="mt-5 flex flex-wrap justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setForm(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saveProduct.isPending}>
                  {saveProduct.isPending && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
                  Save product
                </Button>
              </div>
            </form>
          )}

          {(data?.products ?? []).length === 0 ? (
            <div className="rounded-2xl border border-dashed p-10 text-center">
              <Package className="mx-auto h-8 w-8 text-muted-foreground" />
              <h2 className="mt-3 font-semibold">Your catalogue starts here</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Add your first product to make it available to customers and tenant admins.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {(data?.products ?? []).map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onEdit={() => startEditing(product)}
                />
              ))}
            </div>
          )}
        </div>
      ) : section === "orders" ? (
        <div className="space-y-4">
          {(data?.orders ?? []).length === 0 ? (
            <div className="rounded-2xl border border-dashed p-10 text-center">
              <ClipboardList className="mx-auto h-8 w-8 text-muted-foreground" />
              <h2 className="mt-3 font-semibold">No equipment orders yet</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                New tenant purchases will appear in this order desk.
              </p>
            </div>
          ) : (
            (data?.orders ?? []).map((order) => {
              const draft: OrderShippingDraft = {
                courierName: orderDrafts[order.id]?.courierName ?? order.courier_name ?? "",
                trackingReference:
                  orderDrafts[order.id]?.trackingReference ?? order.tracking_reference ?? "",
                estimatedDeliveryAt:
                  orderDrafts[order.id]?.estimatedDeliveryAt ??
                  (order.estimated_delivery_at ? order.estimated_delivery_at.slice(0, 10) : ""),
                adminNote: orderDrafts[order.id]?.adminNote ?? order.admin_note ?? "",
                eventTitle: orderDrafts[order.id]?.eventTitle ?? "",
                eventDetail: orderDrafts[order.id]?.eventDetail ?? "",
              };
              return (
                <OrderManagerCard
                  key={order.id}
                  order={order}
                  draft={draft}
                  onDraftChange={(patch) =>
                    setOrderDrafts((current) => ({
                      ...current,
                      [order.id]: { ...current[order.id], ...patch },
                    }))
                  }
                  busy={updateOrder.isPending || postOrderEvent.isPending}
                  onConfirmAvailability={() => confirmAvailability.mutate(order.id)}
                  onRetryPayment={() => retryPayment.mutate(order.id)}
                  paymentBusy={
                    (confirmAvailability.isPending && confirmAvailability.variables === order.id) ||
                    (retryPayment.isPending && retryPayment.variables === order.id)
                  }
                  onStatus={(status) => {
                    if (
                      status === "paid" &&
                      !window.confirm(
                        "Confirm payment received and mark this order paid? Use this only after checking the payment.",
                      )
                    ) {
                      return;
                    }
                    if (
                      status === "cancelled" &&
                      order.status === "awaiting_supplier" &&
                      !window.confirm(
                        "Cancel this accepted quote order? No customer payment has been requested yet.",
                      )
                    ) {
                      return;
                    }
                    updateOrder.mutate({
                      orderId: order.id,
                      status,
                      courierName: draft.courierName.trim() || undefined,
                      trackingReference: draft.trackingReference.trim() || undefined,
                      estimatedDeliveryAt: draft.estimatedDeliveryAt.trim() || undefined,
                      adminNote: draft.adminNote.trim(),
                    });
                  }}
                  onPostUpdate={() => {
                    if (!draft.eventTitle.trim()) return;
                    postOrderEvent.mutate({
                      orderId: order.id,
                      title: draft.eventTitle.trim(),
                      detail: draft.eventDetail.trim(),
                      courierName: draft.courierName.trim() || undefined,
                      trackingReference: draft.trackingReference.trim() || undefined,
                      estimatedDeliveryAt: draft.estimatedDeliveryAt.trim() || undefined,
                    });
                  }}
                />
              );
            })
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {(data?.rfqs ?? []).length === 0 ? (
            <div className="rounded-2xl border border-dashed p-10 text-center">
              <FileText className="mx-auto h-8 w-8 text-muted-foreground" />
              <h2 className="mt-3 font-semibold">No quotation requests yet</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Customer requests and attached bills of quantities will appear here.
              </p>
            </div>
          ) : (
            (data?.rfqs ?? []).map((rfq) => (
              <RfqManagerCard
                key={rfq.id}
                rfq={rfq}
                products={data?.products ?? []}
                orders={data?.orders ?? []}
                onSave={(input) => saveRfq.mutate(input)}
                busy={saveRfq.isPending && saveRfq.variables?.rfqId === rfq.id}
                onDownloadFile={() => void downloadRfqFile(rfq.id)}
                onConfirmAvailability={() => {
                  if (rfq.accepted_order_id) confirmAvailability.mutate(rfq.accepted_order_id);
                }}
                onRetryPayment={() => {
                  if (rfq.accepted_order_id) retryPayment.mutate(rfq.accepted_order_id);
                }}
                orderBusy={
                  (confirmAvailability.isPending &&
                    confirmAvailability.variables === rfq.accepted_order_id) ||
                  (retryPayment.isPending && retryPayment.variables === rfq.accepted_order_id)
                }
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

function ShopProductImageField({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);

  const compressForShop = (
    file: File,
  ): Promise<{ dataUrl: string; contentType: "image/jpeg" | "image/png" }> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 900;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            reject(new Error("Could not prepare the image for upload."));
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const contentType = file.type === "image/png" ? "image/png" : "image/jpeg";
          resolve({ dataUrl: canvas.toDataURL(contentType, 0.82), contentType });
        };
        img.onerror = reject;
        img.src = String(event.target?.result ?? "");
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const handleFile = async (file: File) => {
    if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type)) {
      toast.error("Please choose a PNG, JPG, WebP, or GIF image.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Choose an image smaller than 10 MB.");
      return;
    }
    setUploading(true);
    try {
      const { dataUrl, contentType } = await compressForShop(file);
      const base64Data = dataUrl.split(",")[1] ?? "";
      if (!base64Data) throw new Error("Could not prepare the image for upload.");
      const uploaded = await uploadPlatformShopProductImage({
        data: { contentType, base64Data },
      });
      onChange(uploaded.imageUrl);
      toast.success("Product photo uploaded.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not upload the product photo. Try again.",
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">Product picture</span>
        <button
          type="button"
          onClick={() => setShowUrlInput((current) => !current)}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <LinkIcon className="h-3 w-3" />
          {showUrlInput ? "Upload photo" : "Paste HTTPS URL"}
        </button>
      </div>
      {showUrlInput ? (
        <div className="flex gap-2">
          <Input
            type="url"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder="https://example.com/router.jpg"
          />
          {value && (
            <Button type="button" size="icon" variant="outline" onClick={() => onChange("")}>
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      ) : value ? (
        <div className="flex flex-wrap items-center gap-4 rounded-xl border bg-muted/20 p-3">
          <div className="h-20 w-28 shrink-0 overflow-hidden rounded-lg border bg-background">
            <img src={value} alt="Product preview" className="h-full w-full object-cover" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium">
              {value.startsWith("data:") ? "Uploaded product photo" : value}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Shown on the public landing shop and tenant storefront.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void handleFile(file);
              }}
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploading && <LoaderCircle className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Replace
            </Button>
            <Button type="button" size="icon" variant="ghost" onClick={() => onChange("")}>
              <X className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        </div>
      ) : (
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            const file = event.dataTransfer.files?.[0];
            if (file) void handleFile(file);
          }}
          className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-muted-foreground/25 p-5 text-center transition hover:border-primary/50 hover:bg-muted/20"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void handleFile(file);
            }}
          />
          <div className="mb-2 grid h-10 w-10 place-items-center rounded-full bg-primary/10 text-primary">
            {uploading ? (
              <LoaderCircle className="h-5 w-5 animate-spin" />
            ) : (
              <UploadCloud className="h-5 w-5" />
            )}
          </div>
          <p className="text-xs font-semibold">Click to upload product picture or drag & drop</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">PNG, JPG, or WebP</p>
        </div>
      )}
    </div>
  );
}

type RfqInput = Parameters<typeof saveSuperAdminDeviceShopRfq>[0]["data"];
type RfqDraftItem = {
  productId: string;
  sku: string;
  description: string;
  quantity: string;
  unitPriceKes: string;
  taxKes: string;
};

function RfqManagerCard({
  rfq,
  products,
  orders,
  onSave,
  busy,
  onDownloadFile,
  onConfirmAvailability,
  onRetryPayment,
  orderBusy,
}: {
  rfq: Rfq;
  products: Product[];
  orders: Order[];
  onSave: (input: RfqInput) => void;
  busy: boolean;
  onDownloadFile: () => void;
  onConfirmAvailability: () => void;
  onRetryPayment: () => void;
  orderBusy: boolean;
}) {
  const [adminNote, setAdminNote] = useState(rfq.admin_note);
  const [quoteTerms, setQuoteTerms] = useState(rfq.quote_terms);
  const [quoteValidUntil, setQuoteValidUntil] = useState(rfq.quote_valid_until ?? "");
  const [quoteShippingKes, setQuoteShippingKes] = useState(String(rfq.quote_shipping_kes));
  const [quoteItems, setQuoteItems] = useState<RfqDraftItem[]>(
    rfq.quote_items.map((item) => ({
      productId: item.product_id ?? "",
      sku: item.sku,
      description: item.description,
      quantity: String(item.quantity),
      unitPriceKes: String(item.unit_price_kes),
      taxKes: String(item.tax_kes),
    })),
  );
  const order = orders.find((candidate) => candidate.id === rfq.accepted_order_id);
  const totalKes =
    quoteItems.reduce(
      (total, item) =>
        total +
        Number(item.quantity || 0) * Number(item.unitPriceKes || 0) +
        Number(item.taxKes || 0),
      0,
    ) + Number(quoteShippingKes || 0);

  const updateQuoteItem = (index: number, patch: Partial<RfqDraftItem>) =>
    setQuoteItems((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    );
  const save = (status: RfqInput["status"]) => {
    onSave({
      rfqId: rfq.id,
      status,
      adminNote,
      quoteTerms,
      quoteValidUntil: quoteValidUntil || null,
      quoteShippingKes: Number(quoteShippingKes || 0),
      quoteItems: quoteItems.map((item) => ({
        productId: item.productId || null,
        sku: item.sku,
        description: item.description,
        quantity: Number(item.quantity),
        unitPriceKes: Number(item.unitPriceKes),
        taxKes: Number(item.taxKes || 0),
      })),
    });
  };
  const mayEditQuote = [
    "submitted",
    "under_review",
    "supplier_sourcing",
    "quotation_prepared",
    "sent_to_customer",
  ].includes(rfq.status);

  return (
    <article className="rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{rfq.rfq_number}</h3>
            <Badge variant={rfq.status === "sent_to_customer" ? "default" : "secondary"}>
              {rfq.status.replaceAll("_", " ")}
            </Badge>
            {rfq.company_name && <Badge variant="outline">{rfq.company_name}</Badge>}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Received {new Date(rfq.created_at).toLocaleString()}
          </p>
        </div>
        <div className="text-right">
          <p className="font-semibold">{money(rfq.quote_total_kes)}</p>
          <p className="text-xs text-muted-foreground">Current quotation total</p>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <section className="space-y-3 rounded-xl border bg-muted/15 p-3 text-sm">
          <div>
            <p className="font-medium">Customer</p>
            <p className="mt-1">{rfq.contact_name}</p>
            <p className="text-muted-foreground">
              {rfq.email} · {rfq.phone}
            </p>
          </div>
          {(rfq.shipping_town || rfq.shipping_county || rfq.delivery_address) && (
            <div>
              <p className="font-medium">Delivery details</p>
              <p className="text-muted-foreground">
                {[rfq.delivery_address, rfq.shipping_town, rfq.shipping_county]
                  .filter(Boolean)
                  .join(", ")}
              </p>
              {rfq.delivery_note && (
                <p className="text-muted-foreground">Note: {rfq.delivery_note}</p>
              )}
            </div>
          )}
          <div>
            <p className="font-medium">Project summary</p>
            <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{rfq.project_summary}</p>
          </div>
          {rfq.boq_storage_path && (
            <Button type="button" size="sm" variant="outline" onClick={onDownloadFile}>
              <ArrowUpRight className="mr-2 h-4 w-4" />
              Open attached BOQ
            </Button>
          )}
          <div>
            <p className="font-medium">Requested items</p>
            <ul className="mt-1 space-y-1">
              {rfq.requested_items.map((item) => (
                <li key={item.id} className="text-muted-foreground">
                  {item.quantity} × {item.requested_description}
                </li>
              ))}
              {rfq.requested_items.length === 0 && (
                <li className="text-muted-foreground">Items are listed in the attached BOQ.</li>
              )}
            </ul>
          </div>
          {rfq.events.length > 0 && (
            <div>
              <p className="font-medium">Activity</p>
              <ol className="mt-1 space-y-1.5">
                {rfq.events.map((event) => (
                  <li key={event.id} className="text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">{event.title}</span>
                    {event.detail && <> · {event.detail}</>}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>

        <section className="space-y-3">
          {mayEditQuote ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <h4 className="font-medium">Prepare quotation</h4>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setQuoteItems((current) => [
                      ...current,
                      {
                        productId: "",
                        sku: "",
                        description: "",
                        quantity: "1",
                        unitPriceKes: "",
                        taxKes: "0",
                      },
                    ])
                  }
                >
                  <Plus className="mr-1 h-4 w-4" />
                  Add line
                </Button>
              </div>
              {quoteItems.map((item, index) => (
                <div key={`${rfq.id}-quote-${index}`} className="rounded-xl border p-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <select
                      aria-label="Catalogue product"
                      className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm sm:col-span-2"
                      value={item.productId}
                      onChange={(event) => {
                        const product = products.find(
                          (candidate) => candidate.id === event.target.value,
                        );
                        updateQuoteItem(index, {
                          productId: product?.id ?? "",
                          sku: product?.sku ?? "",
                          description: product?.name ?? item.description,
                          unitPriceKes: product ? String(product.price_kes) : item.unitPriceKes,
                        });
                      }}
                    >
                      <option value="">Manual / supplier item</option>
                      {products
                        .filter((product) => product.active)
                        .map((product) => (
                          <option key={product.id} value={product.id}>
                            {product.name} · {product.sku}
                          </option>
                        ))}
                    </select>
                    <Input
                      required
                      aria-label="Quoted item description"
                      placeholder="Description"
                      value={item.description}
                      onChange={(event) =>
                        updateQuoteItem(index, { description: event.target.value })
                      }
                    />
                    <Input
                      aria-label="SKU"
                      placeholder="SKU"
                      value={item.sku}
                      onChange={(event) => updateQuoteItem(index, { sku: event.target.value })}
                    />
                    <Input
                      required
                      aria-label="Quantity"
                      type="number"
                      min={1}
                      max={100000}
                      value={item.quantity}
                      onChange={(event) => updateQuoteItem(index, { quantity: event.target.value })}
                    />
                    <Input
                      required
                      aria-label="Unit price in KES"
                      type="number"
                      min={1}
                      max={1000000}
                      value={item.unitPriceKes}
                      onChange={(event) =>
                        updateQuoteItem(index, { unitPriceKes: event.target.value })
                      }
                    />
                    <Input
                      aria-label="Tax in KES"
                      type="number"
                      min={0}
                      value={item.taxKes}
                      onChange={(event) => updateQuoteItem(index, { taxKes: event.target.value })}
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Remove quotation line ${index + 1}`}
                      onClick={() =>
                        setQuoteItems((current) => current.filter((_, i) => i !== index))
                      }
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="space-y-1 text-sm">
                  <span className="font-medium">Shipping (KES)</span>
                  <Input
                    type="number"
                    min={0}
                    max={2_000_000_000}
                    value={quoteShippingKes}
                    onChange={(event) => setQuoteShippingKes(event.target.value)}
                  />
                </label>
                <label className="space-y-1 text-sm">
                  <span className="font-medium">Valid until</span>
                  <Input
                    type="date"
                    value={quoteValidUntil}
                    onChange={(event) => setQuoteValidUntil(event.target.value)}
                  />
                </label>
              </div>
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Quote terms (required to send)</span>
                <Textarea
                  rows={2}
                  maxLength={3000}
                  value={quoteTerms}
                  onChange={(event) => setQuoteTerms(event.target.value)}
                />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Internal note</span>
                <Textarea
                  rows={2}
                  maxLength={2000}
                  value={adminNote}
                  onChange={(event) => setAdminNote(event.target.value)}
                />
              </label>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                <p className="text-sm font-semibold">Estimated total: {money(totalKes)}</p>
                <div className="flex flex-wrap gap-2">
                  {rfq.status === "submitted" && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => save("under_review")}
                    >
                      Start review
                    </Button>
                  )}
                  {["under_review", "supplier_sourcing"].includes(rfq.status) && (
                    <>
                      {rfq.status === "under_review" && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => save("supplier_sourcing")}
                        >
                          Source items
                        </Button>
                      )}
                      <Button size="sm" disabled={busy} onClick={() => save("quotation_prepared")}>
                        Prepare quote
                      </Button>
                    </>
                  )}
                  {["quotation_prepared", "sent_to_customer"].includes(rfq.status) && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => save(rfq.status as RfqInput["status"])}
                    >
                      {rfq.status === "sent_to_customer" ? "Save & resend" : "Save draft"}
                    </Button>
                  )}
                  {rfq.status === "quotation_prepared" && (
                    <Button size="sm" disabled={busy} onClick={() => save("sent_to_customer")}>
                      Send to customer
                    </Button>
                  )}
                  {!["sent_to_customer"].includes(rfq.status) && (
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={busy}
                      onClick={() => save("rejected")}
                    >
                      Decline
                    </Button>
                  )}
                  {busy && <LoaderCircle className="h-4 w-4 animate-spin self-center" />}
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-xl border p-4">
              <h4 className="font-medium">Quotation summary</h4>
              <p className="mt-1 text-sm text-muted-foreground">
                Valid until {rfq.quote_valid_until ?? "—"} · Shipping{" "}
                {money(rfq.quote_shipping_kes)} · Tax {money(rfq.quote_tax_kes)}
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                {rfq.quote_items.map((item) => (
                  <li key={item.id} className="flex justify-between gap-3">
                    <span>
                      {item.quantity} × {item.description}
                    </span>
                    <span className="shrink-0">{money(item.line_total_kes + item.tax_kes)}</span>
                  </li>
                ))}
              </ul>
              {rfq.quote_terms && (
                <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">
                  {rfq.quote_terms}
                </p>
              )}
              {order && (
                <div className="mt-4 border-t pt-3">
                  <p className="text-sm">
                    Order <strong>{order.order_number}</strong> ·{" "}
                    {STATUS_LABELS[order.status] ?? order.status}
                  </p>
                  {order.status === "awaiting_supplier" && (
                    <Button
                      className="mt-3"
                      size="sm"
                      disabled={orderBusy}
                      onClick={onConfirmAvailability}
                    >
                      {orderBusy && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
                      Confirm availability & request payment
                    </Button>
                  )}
                  {order.status === "pending_payment" && order.payment_status !== "completed" && (
                    <Button
                      className="mt-3"
                      size="sm"
                      variant="outline"
                      disabled={orderBusy}
                      onClick={onRetryPayment}
                    >
                      {orderBusy && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
                      Retry payment prompt
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </article>
  );
}

function ProductCard({ product, onEdit }: { product: Product; onEdit: () => void }) {
  return (
    <article className="flex flex-col rounded-2xl border bg-card p-4 transition hover:border-primary/30 hover:shadow-sm">
      <div className="relative">
        <ShopProductThumbnail
          name={product.name}
          category={product.category}
          imageUrl={product.image_url}
          className="h-40 w-full"
        />
        <Badge
          variant={product.active ? "default" : "secondary"}
          className="absolute right-2.5 top-2.5"
        >
          {product.active ? "Published" : "Hidden"}
        </Badge>
      </div>
      <div className="mt-4 flex-1">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {product.sku} · {CATEGORY_LABELS[product.category] ?? "Other"}
        </p>
        <h3 className="mt-1 font-semibold">{product.name}</h3>
        {product.description && (
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{product.description}</p>
        )}
      </div>
      <div className="mt-4 flex items-end justify-between border-t pt-4">
        <div>
          <p className="font-semibold">{money(product.price_kes)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {product.available_stock} available · {product.stock_reserved} reserved
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={onEdit}>
          <Pencil className="mr-1.5 h-3.5 w-3.5" />
          Edit
        </Button>
      </div>
    </article>
  );
}

function OrderManagerCard({
  order,
  draft,
  onDraftChange,
  onStatus,
  onPostUpdate,
  onConfirmAvailability,
  onRetryPayment,
  paymentBusy,
  busy,
}: {
  order: Order;
  draft: OrderShippingDraft;
  onDraftChange: (patch: Partial<OrderShippingDraft>) => void;
  onStatus: (status: "paid" | "processing" | "shipped" | "delivered" | "cancelled") => void;
  onPostUpdate: () => void;
  onConfirmAvailability: () => void;
  onRetryPayment: () => void;
  paymentBusy: boolean;
  busy: boolean;
}) {
  const actions: {
    status: "paid" | "processing" | "shipped" | "delivered" | "cancelled";
    label: string;
    icon: typeof Check;
    variant?: "default" | "outline" | "destructive";
  }[] =
    order.status === "pending_payment" || order.status === "awaiting_supplier"
      ? [{ status: "cancelled", label: "Cancel order", icon: X, variant: "outline" }]
      : order.status === "payment_review"
        ? [
            { status: "paid", label: "Confirm payment", icon: Check },
            { status: "cancelled", label: "Cancel order", icon: X, variant: "outline" },
          ]
        : order.status === "paid"
          ? [
              { status: "processing", label: "Start processing", icon: Package },
              { status: "cancelled", label: "Cancel order", icon: X, variant: "outline" },
            ]
          : order.status === "processing"
            ? [
                { status: "shipped", label: "Mark shipped", icon: Truck },
                { status: "cancelled", label: "Cancel order", icon: X, variant: "outline" },
              ]
            : order.status === "shipped"
              ? [{ status: "delivered", label: "Mark delivered", icon: Check }]
              : [];
  const paymentVariant =
    order.payment_status === "completed"
      ? "default"
      : order.payment_status === "review"
        ? "destructive"
        : "secondary";
  const canEditLogistics = ["paid", "processing", "shipped"].includes(order.status);

  return (
    <article className="rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{order.order_number}</h3>
            <Badge variant="secondary">{STATUS_LABELS[order.status] ?? order.status}</Badge>
            <Badge variant="outline">
              {DELIVERY_LABELS[order.delivery_method] ?? order.delivery_method}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {order.tenant_name} · {new Date(order.created_at).toLocaleString()}
          </p>
        </div>
        <div className="text-right">
          <p className="font-semibold">{money(order.total_kes)}</p>
          <Badge variant={paymentVariant} className="mt-1">
            Payment {order.payment_status}
          </Badge>
        </div>
      </div>
      {order.payment_review_reason && (
        <div className="mt-4 flex gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-sm">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>
            Payment needs review ({order.payment_review_reason.replaceAll("_", " ")}).
            {order.payment_receipt && (
              <span className="ml-1 font-medium">Receipt {order.payment_receipt}</span>
            )}
          </p>
        </div>
      )}
      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1fr]">
        <div className="space-y-2">
          <p className="text-sm font-medium">Order items</p>
          {order.items.map((item) => (
            <div key={item.id} className="flex justify-between gap-3 text-sm">
              <span className="text-muted-foreground">
                {item.quantity} × {item.product_name} <span className="text-xs">({item.sku})</span>
              </span>
              <span className="shrink-0">{money(item.line_total_kes)}</span>
            </div>
          ))}
        </div>
        <div className="space-y-1.5 text-sm">
          <p>
            <span className="font-medium">Contact:</span> {order.contact_name} · {order.phone}
            {order.alternate_phone ? ` (alt: ${order.alternate_phone})` : ""}
          </p>
          {order.recipient_email && (
            <p>
              <span className="font-medium">Email:</span> {order.recipient_email}
            </p>
          )}
          <p>
            <span className="font-medium">Shipping address:</span>{" "}
            {formatShippingDestination(order)}
          </p>
          {order.delivery_note && (
            <p className="text-muted-foreground">Note: {order.delivery_note}</p>
          )}
          {order.payment_receipt && (
            <p>
              <span className="font-medium">M-Pesa receipt:</span> {order.payment_receipt}
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 border-t pt-4">
        <ShopOrderTrackingTimeline
          status={order.status}
          courierName={order.courier_name}
          trackingReference={order.tracking_reference}
          estimatedDeliveryAt={order.estimated_delivery_at}
          events={order.events}
        />
      </div>

      {order.status === "awaiting_supplier" && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
          <p className="text-sm">
            This accepted quote includes items requiring supplier confirmation. Confirm availability
            before requesting payment.
          </p>
          <Button size="sm" disabled={paymentBusy} onClick={onConfirmAvailability}>
            {paymentBusy && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
            Confirm availability & request payment
          </Button>
        </div>
      )}
      {order.status === "pending_payment" && order.payment_status !== "completed" && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/20 p-3">
          <p className="text-sm text-muted-foreground">
            Re-send the payment prompt if the previous M-Pesa request expired or failed.
          </p>
          <Button size="sm" variant="outline" disabled={paymentBusy} onClick={onRetryPayment}>
            {paymentBusy && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
            Retry payment prompt
          </Button>
        </div>
      )}

      {canEditLogistics && (
        <div className="mt-4 space-y-3 rounded-xl border bg-muted/20 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Shipment & tracking details
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              className="h-9"
              maxLength={100}
              value={draft.courierName}
              onChange={(event) => onDraftChange({ courierName: event.target.value })}
              placeholder="Courier (e.g. Wells Fargo, G4S)"
            />
            <Input
              className="h-9"
              maxLength={160}
              value={draft.trackingReference}
              onChange={(event) => onDraftChange({ trackingReference: event.target.value })}
              placeholder="Tracking / waybill code"
            />
            <Input
              className="h-9"
              type="date"
              value={draft.estimatedDeliveryAt}
              onChange={(event) => onDraftChange({ estimatedDeliveryAt: event.target.value })}
              aria-label="Estimated delivery date"
            />
            <Input
              className="h-9"
              maxLength={1000}
              value={draft.adminNote}
              onChange={(event) => onDraftChange({ adminNote: event.target.value })}
              placeholder="Internal / customer note"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              className="h-9 max-w-xs"
              maxLength={140}
              value={draft.eventTitle}
              onChange={(event) => onDraftChange({ eventTitle: event.target.value })}
              placeholder="Milestone update (e.g. Arrived at Kisumu hub)"
            />
            <Input
              className="h-9 flex-1 min-w-[12rem]"
              maxLength={500}
              value={draft.eventDetail}
              onChange={(event) => onDraftChange({ eventDetail: event.target.value })}
              placeholder="Update detail (optional)"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy || !draft.eventTitle.trim()}
              onClick={onPostUpdate}
            >
              Post update
            </Button>
          </div>
        </div>
      )}

      {actions.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-4">
          {actions.map((action) => (
            <Button
              key={action.status}
              size="sm"
              variant={action.variant ?? "default"}
              disabled={busy}
              onClick={() => onStatus(action.status)}
            >
              {busy ? (
                <LoaderCircle className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <action.icon className="mr-1.5 h-4 w-4" />
              )}
              {action.label}
            </Button>
          ))}
        </div>
      )}
      {order.status === "pending_payment" && (
        <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
          <CircleAlert className="h-3.5 w-3.5" />
          Cancelling releases reserved stock. Payment may still be under way.
        </p>
      )}
    </article>
  );
}
