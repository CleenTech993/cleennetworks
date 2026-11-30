import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  ArrowUpRight,
  Boxes,
  Check,
  CircleAlert,
  ClipboardList,
  LoaderCircle,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  getSuperAdminDeviceShop,
  savePlatformShopProduct,
  updatePlatformShopOrder,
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
  priceKes: string;
  stockOnHand: string;
  active: boolean;
};

const EMPTY_FORM: ProductFormState = {
  sku: "",
  category: "router",
  name: "",
  description: "",
  priceKes: "",
  stockOnHand: "0",
  active: true,
};
const CATEGORY_LABELS: Record<string, string> = {
  router: "Router",
  ont: "ONT",
  access_point: "Wi-Fi access point",
  switch: "Network switch",
  cable: "Fiber & tools",
  other: "Other",
};
const STATUS_LABELS: Record<string, string> = {
  pending_payment: "Awaiting payment",
  payment_review: "Payment review",
  paid: "Paid",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};
const money = (amount: number) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 0,
  }).format(amount);

function SuperAdminDeviceShop() {
  const queryClient = useQueryClient();
  const [section, setSection] = useState<"catalog" | "orders">("catalog");
  const [form, setForm] = useState<ProductFormState | null>(null);
  const [trackingReferences, setTrackingReferences] = useState<Record<string, string>>({});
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
          priceKes: Number(values.priceKes),
          stockOnHand: Number(values.stockOnHand),
          active: values.active,
        },
      }),
    onSuccess: async () => {
      toast.success("Product saved to the platform shop.");
      setForm(null);
      await queryClient.invalidateQueries({ queryKey: ["super-admin-device-shop"] });
    },
    onError: (cause) =>
      toast.error(cause instanceof Error ? cause.message : "Could not save product."),
  });
  const updateOrder = useMutation({
    mutationFn: (input: {
      orderId: string;
      status: "paid" | "processing" | "shipped" | "delivered" | "cancelled";
      trackingReference?: string;
    }) => updatePlatformShopOrder({ data: input }),
    onSuccess: async () => {
      toast.success("Order status updated.");
      await queryClient.invalidateQueries({ queryKey: ["super-admin-device-shop"] });
    },
    onError: (cause) =>
      toast.error(cause instanceof Error ? cause.message : "Could not update order."),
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
            (data?.orders ?? []).map((order) => (
              <OrderManagerCard
                key={order.id}
                order={order}
                trackingReference={trackingReferences[order.id] ?? ""}
                onTrackingChange={(value) =>
                  setTrackingReferences((current) => ({ ...current, [order.id]: value }))
                }
                busy={updateOrder.isPending}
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
                    ...(status === "shipped"
                      ? { trackingReference: trackingReferences[order.id]?.trim() }
                      : {}),
                  });
                }}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

function ProductCard({ product, onEdit }: { product: Product; onEdit: () => void }) {
  return (
    <article className="rounded-2xl border bg-card p-4 transition hover:border-primary/30 hover:shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary">
          <Package className="h-5 w-5" />
        </div>
        <Badge variant={product.active ? "default" : "secondary"}>
          {product.active ? "Published" : "Hidden"}
        </Badge>
      </div>
      <div className="mt-4">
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
  trackingReference,
  onTrackingChange,
  onStatus,
  busy,
}: {
  order: Order;
  trackingReference: string;
  onTrackingChange: (value: string) => void;
  onStatus: (status: "paid" | "processing" | "shipped" | "delivered" | "cancelled") => void;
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

  return (
    <article className="rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{order.order_number}</h3>
            <Badge variant="secondary">{STATUS_LABELS[order.status] ?? order.status}</Badge>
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
          </p>
          <p>
            <span className="font-medium">Deliver to:</span> {order.delivery_address}
          </p>
          {order.delivery_note && (
            <p className="text-muted-foreground">Note: {order.delivery_note}</p>
          )}
          {order.payment_receipt && (
            <p>
              <span className="font-medium">M-Pesa receipt:</span> {order.payment_receipt}
            </p>
          )}
          {order.tracking_reference && (
            <p>
              <span className="font-medium">Tracking:</span> {order.tracking_reference}
            </p>
          )}
        </div>
      </div>
      {actions.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-4">
          {order.status === "processing" && (
            <Input
              className="h-9 max-w-xs"
              maxLength={160}
              value={trackingReference}
              onChange={(event) => onTrackingChange(event.target.value)}
              placeholder="Tracking or delivery reference (optional)"
            />
          )}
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
