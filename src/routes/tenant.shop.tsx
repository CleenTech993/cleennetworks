import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  ArrowUpRight,
  Cable,
  CheckCircle2,
  Clock3,
  CreditCard,
  LoaderCircle,
  Minus,
  Package,
  Plus,
  Router,
  ShoppingBag,
  Truck,
  Wifi,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/dashboard-shell";
import { Textarea } from "@/components/ui/textarea";
import {
  getTenantDeviceShop,
  placeDeviceShopOrder,
  retryDeviceShopPayment,
} from "@/lib/device-shop.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/tenant/shop")({ component: TenantDeviceShop });

type Product = Awaited<ReturnType<typeof getTenantDeviceShop>>["products"][number];
type Order = Awaited<ReturnType<typeof getTenantDeviceShop>>["orders"][number];

const money = (amount: number) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 0,
  }).format(amount);
const categoryLabel: Record<string, string> = {
  router: "Routers",
  ont: "ONTs",
  access_point: "Wi-Fi",
  switch: "Switches",
  cable: "Fiber & tools",
  other: "Other",
};
const categoryIcon: Record<string, typeof Router> = {
  router: Router,
  ont: Wifi,
  access_point: Wifi,
  switch: Cable,
  cable: Cable,
  other: Package,
};
const orderStatusLabel: Record<string, string> = {
  pending_payment: "Awaiting payment",
  payment_review: "Payment review",
  paid: "Paid",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

function TenantDeviceShop() {
  const queryClient = useQueryClient();
  const [cart, setCart] = useState<Record<string, number>>({});
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryNote, setDeliveryNote] = useState("");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["tenant-device-shop"],
    queryFn: () => getTenantDeviceShop(),
    refetchInterval: 30_000,
  });
  const checkout = useMutation({
    mutationFn: () =>
      placeDeviceShopOrder({
        data: {
          contactName,
          phone,
          deliveryAddress,
          deliveryNote,
          items: Object.entries(cart).map(([productId, quantity]) => ({ productId, quantity })),
        },
      }),
    onSuccess: async (result) => {
      toast.success(`${result.message} Order ${result.orderNumber} is awaiting payment.`);
      setCart({});
      setDeliveryNote("");
      await queryClient.invalidateQueries({ queryKey: ["tenant-device-shop"] });
    },
    onError: (cause) =>
      toast.error(cause instanceof Error ? cause.message : "Could not place order."),
  });
  const retryPayment = useMutation({
    mutationFn: (orderId: string) => retryDeviceShopPayment({ data: { orderId } }),
    onSuccess: async (result) => {
      toast.success(result.message);
      await queryClient.invalidateQueries({ queryKey: ["tenant-device-shop"] });
    },
    onError: (cause) =>
      toast.error(cause instanceof Error ? cause.message : "Could not retry payment."),
  });

  const products = data?.products ?? [];
  const selected = products.filter((product) => (cart[product.id] ?? 0) > 0);
  const cartTotal = selected.reduce(
    (total, product) => total + product.price_kes * (cart[product.id] ?? 0),
    0,
  );
  const changeQuantity = (product: Product, amount: number) => {
    setCart((current) => {
      const quantity = (current[product.id] ?? 0) + amount;
      if (quantity <= 0) {
        const next = { ...current };
        delete next[product.id];
        return next;
      }
      if (quantity > Math.min(product.available_stock, 20)) return current;
      return { ...current, [product.id]: quantity };
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Network equipment shop"
        description="Reliable gear for your ISP, sold and fulfilled by the Cleen Networks platform team."
      />
      <section className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:p-7">
        <div className="pointer-events-none absolute -right-14 -top-20 h-56 w-56 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="max-w-2xl">
            <Badge variant="secondary" className="mb-3 gap-1.5">
              <ShoppingBag className="h-3.5 w-3.5" />
              Built for ISP operators
            </Badge>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Keep your network moving.
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              Shop routers, ONTs and network essentials. Pay securely with an M-Pesa prompt and
              follow every order from your console.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 lg:min-w-[26rem]">
            {[
              { icon: CreditCard, title: "M-Pesa checkout", subtitle: "Platform Buy Goods" },
              { icon: Truck, title: "Direct delivery", subtitle: "Address collected at checkout" },
              {
                icon: CheckCircle2,
                title: "Order tracking",
                subtitle: "Status updated by our team",
              },
            ].map((item) => (
              <div key={item.title} className="rounded-xl border bg-background/80 p-3">
                <item.icon className="mb-2 h-4 w-4 text-primary" />
                <p className="text-xs font-semibold">{item.title}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">{item.subtitle}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
          <p className="font-medium">The equipment shop could not be loaded.</p>
          <p className="mt-1 text-muted-foreground">{error.message}</p>
          <Button className="mt-3" size="sm" variant="outline" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section>
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Shop equipment</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {products.length} {products.length === 1 ? "product" : "products"} available
              </p>
            </div>
            {selected.length > 0 && (
              <Badge variant="secondary">{selected.length} in your cart</Badge>
            )}
          </div>

          {isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <div key={item} className="h-56 animate-pulse rounded-2xl border bg-muted/40" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-2xl border border-dashed p-10 text-center">
              <Package className="mx-auto h-8 w-8 text-muted-foreground" />
              <h3 className="mt-3 font-semibold">The catalogue is being stocked</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Check back soon for available network equipment.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
              {products.map((product) => {
                const Icon = categoryIcon[product.category] ?? Package;
                const quantity = cart[product.id] ?? 0;
                return (
                  <article
                    key={product.id}
                    className="group flex min-h-60 flex-col rounded-2xl border bg-card p-4 transition hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="grid h-12 w-12 place-items-center rounded-xl bg-primary/10 text-primary">
                        <Icon className="h-5 w-5" />
                      </div>
                      <Badge variant="outline">
                        {categoryLabel[product.category] ?? "Equipment"}
                      </Badge>
                    </div>
                    <div className="mt-4 flex-1">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        {product.sku}
                      </p>
                      <h3 className="mt-1 font-semibold leading-5">{product.name}</h3>
                      {product.description && (
                        <p className="mt-2 line-clamp-2 text-sm leading-5 text-muted-foreground">
                          {product.description}
                        </p>
                      )}
                    </div>
                    <div className="mt-4 flex items-end justify-between gap-3 border-t pt-4">
                      <div>
                        <p className="font-semibold">{money(product.price_kes)}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {product.available_stock > 0
                            ? `${product.available_stock} available`
                            : "Out of stock"}
                        </p>
                      </div>
                      {quantity === 0 ? (
                        <Button
                          size="sm"
                          disabled={product.available_stock < 1}
                          onClick={() => changeQuantity(product, 1)}
                        >
                          <Plus className="mr-1.5 h-4 w-4" />
                          Add
                        </Button>
                      ) : (
                        <div className="flex items-center gap-1 rounded-lg border p-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            aria-label={`Remove one ${product.name}`}
                            onClick={() => changeQuantity(product, -1)}
                          >
                            <Minus className="h-4 w-4" />
                          </Button>
                          <span className="w-7 text-center text-sm font-semibold">{quantity}</span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            aria-label={`Add one ${product.name}`}
                            disabled={quantity >= Math.min(product.available_stock, 20)}
                            onClick={() => changeQuantity(product, 1)}
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <aside className="rounded-2xl border bg-card p-4 sm:p-5 xl:sticky xl:top-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold">Your order</h2>
              <p className="mt-1 text-xs text-muted-foreground">Secure checkout with M-Pesa</p>
            </div>
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
              <ShoppingBag className="h-5 w-5" />
            </div>
          </div>
          {selected.length === 0 ? (
            <div className="my-5 rounded-xl border border-dashed bg-muted/20 px-4 py-6 text-center">
              <p className="text-sm font-medium">Your cart is ready</p>
              <p className="mt-1 text-xs text-muted-foreground">Add equipment to get started.</p>
            </div>
          ) : (
            <div className="my-4 space-y-3">
              {selected.map((product) => (
                <div key={product.id} className="flex justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{product.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {cart[product.id]} × {money(product.price_kes)}
                    </p>
                  </div>
                  <p className="shrink-0 font-medium">
                    {money(product.price_kes * cart[product.id])}
                  </p>
                </div>
              ))}
              <div className="flex justify-between border-t pt-3 font-semibold">
                <span>Total</span>
                <span>{money(cartTotal)}</span>
              </div>
            </div>
          )}
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              checkout.mutate();
            }}
          >
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">Contact name</span>
              <Input
                required
                maxLength={120}
                value={contactName}
                onChange={(event) => setContactName(event.target.value)}
                placeholder="Name for this order"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">M-Pesa phone</span>
              <Input
                required
                type="tel"
                maxLength={30}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="07XX XXX XXX"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">Delivery address</span>
              <Textarea
                required
                maxLength={500}
                rows={2}
                value={deliveryAddress}
                onChange={(event) => setDeliveryAddress(event.target.value)}
                placeholder="Town, area, building or delivery instructions"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">
                Delivery note <span className="text-muted-foreground">(optional)</span>
              </span>
              <Input
                maxLength={1000}
                value={deliveryNote}
                onChange={(event) => setDeliveryNote(event.target.value)}
                placeholder="Anything our delivery team should know?"
              />
            </label>
            <Button className="w-full" disabled={selected.length === 0 || checkout.isPending}>
              {checkout.isPending ? (
                <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <CreditCard className="mr-2 h-4 w-4" />
              )}
              {checkout.isPending ? "Starting checkout…" : "Place order & pay"}
              {!checkout.isPending && <ArrowUpRight className="ml-auto h-4 w-4" />}
            </Button>
            <p className="text-center text-[11px] leading-4 text-muted-foreground">
              Stock remains reserved while payment is pending. Delivery arrangements are confirmed
              by the platform team.
            </p>
          </form>
        </aside>
      </div>

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Your orders</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Payment and delivery progress for equipment purchased through the platform.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Refresh
          </Button>
        </div>
        {(data?.orders ?? []).length === 0 ? (
          <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            Orders you place will appear here.
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {(data?.orders ?? []).map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                retrying={retryPayment.isPending}
                onRetry={() => retryPayment.mutate(order.id)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function OrderCard({
  order,
  retrying,
  onRetry,
}: {
  order: Order;
  retrying: boolean;
  onRetry: () => void;
}) {
  const badgeVariant =
    order.status === "paid" || order.status === "processing" || order.status === "shipped"
      ? "default"
      : order.status === "cancelled"
        ? "destructive"
        : "secondary";
  const retryReady =
    order.payment_status === "failed" ||
    Date.now() - new Date(order.updated_at).getTime() >= 10 * 60 * 1000;
  return (
    <article className="rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Order</p>
          <h3 className="mt-1 font-semibold">{order.order_number}</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {new Date(order.created_at).toLocaleString()}
          </p>
        </div>
        <Badge variant={badgeVariant}>{orderStatusLabel[order.status] ?? order.status}</Badge>
      </div>
      <div className="mt-4 space-y-2 border-y py-3">
        {order.items.map((item) => (
          <div key={item.id} className="flex justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-muted-foreground">
              {item.quantity} × {item.product_name}
            </span>
            <span className="shrink-0 font-medium">{money(item.line_total_kes)}</span>
          </div>
        ))}
        <div className="flex justify-between pt-1 text-sm font-semibold">
          <span>Total</span>
          <span>{money(order.total_kes)}</span>
        </div>
      </div>
      <div className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
        <p>
          <span className="font-medium text-foreground">Payment:</span>{" "}
          {order.payment_status === "completed" ? "Paid" : order.payment_status.replace("_", " ")}
        </p>
        {order.payment_receipt && (
          <p>
            <span className="font-medium text-foreground">Receipt:</span> {order.payment_receipt}
          </p>
        )}
        <p className="sm:col-span-2">
          <span className="font-medium text-foreground">Deliver to:</span> {order.delivery_address}
        </p>
        {order.tracking_reference && (
          <p className="sm:col-span-2">
            <span className="font-medium text-foreground">Tracking:</span>{" "}
            {order.tracking_reference}
          </p>
        )}
      </div>
      {order.payment_review_reason && (
        <p className="mt-3 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
          The platform team is reviewing this payment. Your order status will update when it is
          resolved.
        </p>
      )}
      {order.status === "pending_payment" && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/50 p-3">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock3 className="h-3.5 w-3.5" />
            {order.payment_status === "failed"
              ? "Payment was not completed."
              : "Complete the M-Pesa prompt to confirm your order."}
          </p>
          {retryReady ? (
            <Button size="sm" variant="outline" onClick={onRetry} disabled={retrying}>
              {retrying ? (
                <LoaderCircle className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <CreditCard className="mr-1.5 h-4 w-4" />
              )}
              Send prompt again
            </Button>
          ) : (
            <span className="text-xs text-muted-foreground">
              You can request another prompt after 10 minutes.
            </span>
          )}
        </div>
      )}
    </article>
  );
}
