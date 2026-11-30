import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  CreditCard,
  LoaderCircle,
  MapPin,
  Minus,
  Package,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard-shell";
import {
  ShopOrderTrackingTimeline,
  ShopProductThumbnail,
} from "@/components/shop-order-tracking";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  formatShippingDestination,
  formatShopKes,
  SHOP_CATEGORY_LABELS,
  SHOP_CATEGORY_ORDER,
  SHOP_DELIVERY_METHODS,
  SHOP_ORDER_STATUS_LABELS,
  type ShopDeliveryMethod,
} from "@/lib/device-shop-catalog";
import {
  cancelTenantShopOrder,
  confirmTenantShopOrderDelivery,
  getTenantDeviceShop,
  placeDeviceShopOrder,
  retryDeviceShopPayment,
  updateTenantShopOrderShipping,
} from "@/lib/device-shop.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/tenant/shop")({
  validateSearch: (search: Record<string, unknown>): { product?: string } =>
    typeof search.product === "string" ? { product: search.product } : {},
  component: TenantDeviceShop,
});

type Product = Awaited<ReturnType<typeof getTenantDeviceShop>>["products"][number];
type Order = Awaited<ReturnType<typeof getTenantDeviceShop>>["orders"][number];

const money = formatShopKes;
const categoryLabel = SHOP_CATEGORY_LABELS;
const orderStatusLabel = SHOP_ORDER_STATUS_LABELS;
const deliveryMethodLabel = Object.fromEntries(
  SHOP_DELIVERY_METHODS.map((method) => [method.value, method.label]),
);

function TenantDeviceShop() {
  const { product: initialProductId } = Route.useSearch();
  const appliedInitialProductRef = useRef<string | undefined>(undefined);
  const queryClient = useQueryClient();
  const [cart, setCart] = useState<Record<string, number>>({});
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [productSearch, setProductSearch] = useState("");
  const [orderSearch, setOrderSearch] = useState("");

  const [deliveryMethod, setDeliveryMethod] = useState<ShopDeliveryMethod>("courier");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [alternatePhone, setAlternatePhone] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [shippingCounty, setShippingCounty] = useState("");
  const [shippingTown, setShippingTown] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryNote, setDeliveryNote] = useState("");

  const [editingShipping, setEditingShipping] = useState<{
    orderId: string;
    orderNumber: string;
    contactName: string;
    deliveryMethod: ShopDeliveryMethod;
    shippingCounty: string;
    shippingTown: string;
    deliveryAddress: string;
    deliveryNote: string;
    alternatePhone: string;
    recipientEmail: string;
  } | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["tenant-device-shop"],
    queryFn: () => getTenantDeviceShop(),
    refetchInterval: 30_000,
  });

  useEffect(() => {
    if (!initialProductId || appliedInitialProductRef.current === initialProductId) return;
    const match = (data?.products ?? []).find(
      (item) => item.id === initialProductId && item.available_stock > 0,
    );
    if (!match) return;
    appliedInitialProductRef.current = initialProductId;
    setCart((current) => (current[match.id] ? current : { ...current, [match.id]: 1 }));
  }, [data?.products, initialProductId]);

  const invalidateShop = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["tenant-device-shop"] }),
      queryClient.invalidateQueries({ queryKey: ["public-device-shop-catalog"] }),
    ]);
  };

  const checkout = useMutation({
    mutationFn: () =>
      placeDeviceShopOrder({
        data: {
          contactName,
          phone,
          alternatePhone,
          recipientEmail,
          deliveryMethod,
          shippingCounty,
          shippingTown,
          deliveryAddress,
          deliveryNote,
          items: Object.entries(cart).map(([productId, quantity]) => ({ productId, quantity })),
        },
      }),
    onSuccess: async (result) => {
      toast.success(`${result.message} Order ${result.orderNumber} is awaiting payment.`);
      setCart({});
      setDeliveryNote("");
      await invalidateShop();
    },
    onError: (cause) =>
      toast.error(cause instanceof Error ? cause.message : "Could not place order."),
  });

  const retryPayment = useMutation({
    mutationFn: (orderId: string) => retryDeviceShopPayment({ data: { orderId } }),
    onSuccess: async (result) => {
      toast.success(result.message);
      await invalidateShop();
    },
    onError: (cause) =>
      toast.error(cause instanceof Error ? cause.message : "Could not retry payment."),
  });

  const saveShipping = useMutation({
    mutationFn: (values: NonNullable<typeof editingShipping>) =>
      updateTenantShopOrderShipping({
        data: {
          orderId: values.orderId,
          contactName: values.contactName,
          deliveryMethod: values.deliveryMethod,
          shippingCounty: values.shippingCounty,
          shippingTown: values.shippingTown,
          deliveryAddress: values.deliveryAddress,
          deliveryNote: values.deliveryNote,
          alternatePhone: values.alternatePhone,
          recipientEmail: values.recipientEmail,
        },
      }),
    onSuccess: async () => {
      toast.success("Shipping details updated.");
      setEditingShipping(null);
      await invalidateShop();
    },
    onError: (cause) =>
      toast.error(cause instanceof Error ? cause.message : "Could not update shipping details."),
  });

  const cancelOrder = useMutation({
    mutationFn: (orderId: string) => cancelTenantShopOrder({ data: { orderId } }),
    onSuccess: async () => {
      toast.success("Order cancelled and reserved stock released.");
      await invalidateShop();
    },
    onError: (cause) =>
      toast.error(cause instanceof Error ? cause.message : "Could not cancel order."),
  });

  const confirmDelivery = useMutation({
    mutationFn: (orderId: string) => confirmTenantShopOrderDelivery({ data: { orderId } }),
    onSuccess: async () => {
      toast.success("Delivery confirmed. Thank you!");
      await invalidateShop();
    },
    onError: (cause) =>
      toast.error(cause instanceof Error ? cause.message : "Could not confirm delivery."),
  });

  const products = useMemo(() => data?.products ?? [], [data?.products]);
  const availableCategories = useMemo(
    () =>
      SHOP_CATEGORY_ORDER.filter((category) =>
        products.some((product) => product.category === category),
      ),
    [products],
  );
  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((product) => {
      if (selectedCategory !== "all" && product.category !== selectedCategory) return false;
      if (!q) return true;
      return [product.name, product.sku, product.description].some((field) =>
        field.toLowerCase().includes(q),
      );
    });
  }, [products, selectedCategory, productSearch]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    const list = data?.orders ?? [];
    if (!q) return list;
    return list.filter((order) =>
      [
        order.order_number,
        order.tracking_reference ?? "",
        order.courier_name ?? "",
        order.shipping_town ?? "",
        order.shipping_county ?? "",
        order.status,
      ].some((field) => field.toLowerCase().includes(q)),
    );
  }, [data?.orders, orderSearch]);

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
              Shop routers, ONTs and network essentials. Enter your shipping details, pay with
              M-Pesa, and follow every shipment milestone live.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 lg:min-w-[26rem]">
            {[
              { icon: CreditCard, title: "M-Pesa checkout", subtitle: "Platform Buy Goods" },
              { icon: Truck, title: "Flexible shipping", subtitle: "Courier, rider or pickup" },
              {
                icon: CheckCircle2,
                title: "Live tracking",
                subtitle: "Waybill & delivery timeline",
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

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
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

          {products.length > 0 && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={selectedCategory === "all" ? "default" : "outline"}
                  className="h-8 rounded-full text-xs"
                  onClick={() => setSelectedCategory("all")}
                >
                  All ({products.length})
                </Button>
                {availableCategories.map((category) => (
                  <Button
                    key={category}
                    type="button"
                    size="sm"
                    variant={selectedCategory === category ? "default" : "outline"}
                    className="h-8 rounded-full text-xs"
                    onClick={() => setSelectedCategory(category)}
                  >
                    {categoryLabel[category] ?? category}
                  </Button>
                ))}
              </div>
              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={productSearch}
                  onChange={(event) => setProductSearch(event.target.value)}
                  placeholder="Search equipment or SKU…"
                  className="h-9 pl-9"
                />
              </div>
            </div>
          )}

          {isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <div key={item} className="h-64 animate-pulse rounded-2xl border bg-muted/40" />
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
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
              No equipment matched your search.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
              {filteredProducts.map((product) => {
                const quantity = cart[product.id] ?? 0;
                return (
                  <article
                    key={product.id}
                    className="group flex flex-col rounded-2xl border bg-card p-4 transition hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md"
                  >
                    <div className="relative">
                      <ShopProductThumbnail
                        name={product.name}
                        category={product.category}
                        imageUrl={product.image_url}
                        className="h-44 w-full"
                      />
                      <Badge variant="secondary" className="absolute right-2.5 top-2.5">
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
              <h2 className="font-semibold">Checkout & shipping</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Enter delivery details and pay with M-Pesa
              </p>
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
            <div className="space-y-1.5 text-sm">
              <span className="font-medium">Delivery method</span>
              <div className="grid gap-1.5">
                {SHOP_DELIVERY_METHODS.map((option) => (
                  <label
                    key={option.value}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-2.5 text-xs transition ${
                      deliveryMethod === option.value
                        ? "border-primary bg-primary/5"
                        : "hover:bg-muted/30"
                    }`}
                  >
                    <input
                      type="radio"
                      name="deliveryMethod"
                      value={option.value}
                      checked={deliveryMethod === option.value}
                      onChange={() => setDeliveryMethod(option.value)}
                      className="mt-0.5 accent-primary"
                    />
                    <span>
                      <span className="block font-semibold text-foreground">{option.label}</span>
                      <span className="text-muted-foreground">{option.detail}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">Recipient name</span>
                <Input
                  required
                  maxLength={120}
                  value={contactName}
                  onChange={(event) => setContactName(event.target.value)}
                  placeholder="Full name"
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
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">
                  Backup phone <span className="text-muted-foreground">(optional)</span>
                </span>
                <Input
                  type="tel"
                  maxLength={30}
                  value={alternatePhone}
                  onChange={(event) => setAlternatePhone(event.target.value)}
                  placeholder="07XX XXX XXX"
                />
              </label>
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">
                  Email <span className="text-muted-foreground">(optional)</span>
                </span>
                <Input
                  type="email"
                  maxLength={254}
                  value={recipientEmail}
                  onChange={(event) => setRecipientEmail(event.target.value)}
                  placeholder="orders@isp.co.ke"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">County</span>
                <Input
                  required={deliveryMethod !== "pickup"}
                  maxLength={80}
                  value={shippingCounty}
                  onChange={(event) => setShippingCounty(event.target.value)}
                  placeholder="e.g. Kakamega, Nairobi"
                />
              </label>
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">Town / Area</span>
                <Input
                  required={deliveryMethod !== "pickup"}
                  maxLength={80}
                  value={shippingTown}
                  onChange={(event) => setShippingTown(event.target.value)}
                  placeholder="e.g. Lurambi, Westlands"
                />
              </label>
            </div>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">Street, building & delivery address</span>
              <Textarea
                required
                maxLength={500}
                rows={2}
                value={deliveryAddress}
                onChange={(event) => setDeliveryAddress(event.target.value)}
                placeholder="Building name, floor, shop/office number or pickup instructions"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">
                Delivery note / landmarks <span className="text-muted-foreground">(optional)</span>
              </span>
              <Input
                maxLength={1000}
                value={deliveryNote}
                onChange={(event) => setDeliveryNote(event.target.value)}
                placeholder="Preferred courier, landmarks or receiving hours"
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
              Stock remains reserved while payment is pending. Edit shipping details anytime before
              packing starts.
            </p>
          </form>
        </aside>
      </div>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Track your orders</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Follow payment status, courier waybills, and delivery milestones for your orders.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(data?.orders ?? []).length > 0 && (
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={orderSearch}
                  onChange={(event) => setOrderSearch(event.target.value)}
                  placeholder="Order #, tracking code, town…"
                  className="h-9 w-56 pl-8 text-xs"
                />
              </div>
            )}
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Refresh
            </Button>
          </div>
        </div>
        {filteredOrders.length === 0 ? (
          <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            {(data?.orders ?? []).length === 0
              ? "Orders you place will appear here with live shipment tracking."
              : "No orders matched your filter."}
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {filteredOrders.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                retrying={retryPayment.isPending}
                cancelling={cancelOrder.isPending}
                confirming={confirmDelivery.isPending}
                onRetry={() => retryPayment.mutate(order.id)}
                onCancel={() => {
                  if (window.confirm(`Cancel order ${order.order_number} and release stock?`)) {
                    cancelOrder.mutate(order.id);
                  }
                }}
                onConfirmDelivery={() => confirmDelivery.mutate(order.id)}
                onEditShipping={() =>
                  setEditingShipping({
                    orderId: order.id,
                    orderNumber: order.order_number,
                    contactName: order.contact_name,
                    deliveryMethod: (order.delivery_method as ShopDeliveryMethod) || "courier",
                    shippingCounty: order.shipping_county ?? "",
                    shippingTown: order.shipping_town ?? "",
                    deliveryAddress: order.delivery_address,
                    deliveryNote: order.delivery_note ?? "",
                    alternatePhone: order.alternate_phone ?? "",
                    recipientEmail: order.recipient_email ?? "",
                  })
                }
              />
            ))}
          </div>
        )}
      </section>

      <Dialog open={!!editingShipping} onOpenChange={(open) => !open && setEditingShipping(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Update shipping details</DialogTitle>
            <DialogDescription>
              Edit delivery instructions for order {editingShipping?.orderNumber} before packing
              begins.
            </DialogDescription>
          </DialogHeader>
          {editingShipping && (
            <form
              className="space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                saveShipping.mutate(editingShipping);
              }}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-sm">
                  <span className="font-medium">Delivery method</span>
                  <select
                    className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
                    value={editingShipping.deliveryMethod}
                    onChange={(event) =>
                      setEditingShipping({
                        ...editingShipping,
                        deliveryMethod: event.target.value as ShopDeliveryMethod,
                      })
                    }
                  >
                    {SHOP_DELIVERY_METHODS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-sm">
                  <span className="font-medium">Recipient name</span>
                  <Input
                    required
                    maxLength={120}
                    value={editingShipping.contactName}
                    onChange={(event) =>
                      setEditingShipping({ ...editingShipping, contactName: event.target.value })
                    }
                  />
                </label>
                <label className="space-y-1 text-sm">
                  <span className="font-medium">County</span>
                  <Input
                    maxLength={80}
                    value={editingShipping.shippingCounty}
                    onChange={(event) =>
                      setEditingShipping({ ...editingShipping, shippingCounty: event.target.value })
                    }
                  />
                </label>
                <label className="space-y-1 text-sm">
                  <span className="font-medium">Town / Area</span>
                  <Input
                    maxLength={80}
                    value={editingShipping.shippingTown}
                    onChange={(event) =>
                      setEditingShipping({ ...editingShipping, shippingTown: event.target.value })
                    }
                  />
                </label>
                <label className="space-y-1 text-sm">
                  <span className="font-medium">Backup phone</span>
                  <Input
                    type="tel"
                    maxLength={30}
                    value={editingShipping.alternatePhone}
                    onChange={(event) =>
                      setEditingShipping({ ...editingShipping, alternatePhone: event.target.value })
                    }
                  />
                </label>
                <label className="space-y-1 text-sm">
                  <span className="font-medium">Email</span>
                  <Input
                    type="email"
                    maxLength={254}
                    value={editingShipping.recipientEmail}
                    onChange={(event) =>
                      setEditingShipping({ ...editingShipping, recipientEmail: event.target.value })
                    }
                  />
                </label>
              </div>
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Street, building & delivery address</span>
                <Textarea
                  required
                  rows={2}
                  maxLength={500}
                  value={editingShipping.deliveryAddress}
                  onChange={(event) =>
                    setEditingShipping({ ...editingShipping, deliveryAddress: event.target.value })
                  }
                />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium">Delivery note</span>
                <Input
                  maxLength={1000}
                  value={editingShipping.deliveryNote}
                  onChange={(event) =>
                    setEditingShipping({ ...editingShipping, deliveryNote: event.target.value })
                  }
                />
              </label>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditingShipping(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saveShipping.isPending}>
                  {saveShipping.isPending && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
                  Save shipping details
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function OrderCard({
  order,
  retrying,
  cancelling,
  confirming,
  onRetry,
  onCancel,
  onConfirmDelivery,
  onEditShipping,
}: {
  order: Order;
  retrying: boolean;
  cancelling: boolean;
  confirming: boolean;
  onRetry: () => void;
  onCancel: () => void;
  onConfirmDelivery: () => void;
  onEditShipping: () => void;
}) {
  const badgeVariant =
    order.status === "paid" ||
    order.status === "processing" ||
    order.status === "shipped" ||
    order.status === "delivered"
      ? "default"
      : order.status === "cancelled"
        ? "destructive"
        : "secondary";
  const retryReady =
    order.payment_status === "failed" ||
    Date.now() - new Date(order.updated_at).getTime() >= 10 * 60 * 1000;
  const canEditShipping = ["pending_payment", "payment_review", "paid"].includes(order.status);

  return (
    <article className="rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Order</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{order.order_number}</h3>
            <Badge variant="outline">
              {deliveryMethodLabel[order.delivery_method] ?? order.delivery_method}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {new Date(order.created_at).toLocaleString()}
          </p>
        </div>
        <Badge variant={badgeVariant}>{orderStatusLabel[order.status] ?? order.status}</Badge>
      </div>

      <div className="mt-4">
        <ShopOrderTrackingTimeline
          status={order.status}
          courierName={order.courier_name}
          trackingReference={order.tracking_reference}
          estimatedDeliveryAt={order.estimated_delivery_at}
          events={order.events}
        />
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
          <span className="font-medium text-foreground">Recipient:</span> {order.contact_name} ·{" "}
          {order.phone}
          {order.alternate_phone ? ` (alt: ${order.alternate_phone})` : ""}
        </p>
        <p className="flex items-start gap-1.5 sm:col-span-2">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          <span>
            <span className="font-medium text-foreground">Ship to:</span>{" "}
            {formatShippingDestination(order)}
          </span>
        </p>
        {order.delivery_note && (
          <p className="sm:col-span-2">
            <span className="font-medium text-foreground">Note:</span> {order.delivery_note}
          </p>
        )}
        {order.admin_note && (
          <p className="sm:col-span-2">
            <span className="font-medium text-foreground">Platform update:</span> {order.admin_note}
          </p>
        )}
      </div>
      {order.payment_review_reason && (
        <p className="mt-3 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
          The platform team is reviewing this payment. Your order status will update when it is
          resolved.
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        {canEditShipping && (
          <Button type="button" size="sm" variant="outline" onClick={onEditShipping}>
            <Pencil className="mr-1.5 h-3.5 w-3.5" />
            Edit shipping
          </Button>
        )}
        {order.status === "shipped" && (
          <Button type="button" size="sm" disabled={confirming} onClick={onConfirmDelivery}>
            {confirming ? (
              <LoaderCircle className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
            )}
            Confirm received
          </Button>
        )}
        {order.status === "pending_payment" && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="text-destructive hover:text-destructive"
            disabled={cancelling}
            onClick={onCancel}
          >
            <X className="mr-1 h-3.5 w-3.5" />
            Cancel order
          </Button>
        )}
      </div>
      {order.status === "pending_payment" && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/50 p-3">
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
