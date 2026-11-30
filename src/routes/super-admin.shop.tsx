import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import {
  ArrowUpRight,
  Boxes,
  Check,
  CircleAlert,
  ClipboardList,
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
  savePlatformShopProduct,
  updatePlatformShopOrder,
  uploadPlatformShopProductImage,
} from "@/lib/device-shop.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/super-admin/shop")({ component: SuperAdminDeviceShop });

type ShopData = Awaited<ReturnType<typeof getSuperAdminDeviceShop>>;
type Product = ShopData["products"][number];
type Order = ShopData["orders"][number];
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
  const [section, setSection] = useState<"catalog" | "orders">("catalog");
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
        description="Manage the platform-owned equipment catalogue, stock and tenant orders."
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
              Publish products for tenant administrators, collect payment through platform Buy Goods
              STK, then manage delivery from the order desk.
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
                    Changes are reflected in the tenant storefront immediately.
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
                Add your first product to make it available to tenant admins.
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
      ) : (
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
                  onStatus={(status) => {
                    if (
                      status === "paid" &&
                      !window.confirm(
                        "Confirm payment received and mark this order paid? Use this only after checking the payment.",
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
  busy,
}: {
  order: Order;
  draft: OrderShippingDraft;
  onDraftChange: (patch: Partial<OrderShippingDraft>) => void;
  onStatus: (status: "paid" | "processing" | "shipped" | "delivered" | "cancelled") => void;
  onPostUpdate: () => void;
  busy: boolean;
}) {
  const actions: {
    status: "paid" | "processing" | "shipped" | "delivered" | "cancelled";
    label: string;
    icon: typeof Check;
    variant?: "default" | "outline" | "destructive";
  }[] =
    order.status === "pending_payment"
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
