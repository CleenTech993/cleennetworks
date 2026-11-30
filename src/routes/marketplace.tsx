import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  LoaderCircle,
  MapPin,
  Minus,
  PackageCheck,
  Plus,
  Search,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";
import { ShopOrderTrackingTimeline, ShopProductThumbnail } from "@/components/shop-order-tracking";
import { Brand } from "@/components/brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  formatShopKes,
  SHOP_CATEGORY_LABELS,
  SHOP_CATEGORY_ORDER,
  SHOP_DELIVERY_METHODS,
  SHOP_ORDER_STATUS_LABELS,
} from "@/lib/device-shop-catalog";
import {
  getPublicDeviceShopCatalog,
  getPublicDeviceShopRfq,
  placePublicDeviceShopOrder,
  respondPublicDeviceShopRfq,
  retryPublicDeviceShopPayment,
  submitPublicDeviceShopRfq,
  trackPublicDeviceShopOrder,
} from "@/lib/device-shop.functions";

export const Route = createFileRoute("/marketplace")({
  head: () => ({
    meta: [
      { title: "Network Equipment Marketplace | NetGrid" },
      {
        name: "description",
        content:
          "Buy network equipment for your ISP with guest checkout, M-Pesa payments, order tracking, and custom quotations.",
      },
    ],
  }),
  component: Marketplace,
});

type Cart = Record<string, number>;
type RfqItem = { description: string; quantity: string; productId: string };
type CheckoutFields = {
  contactName: string;
  contactEmail: string;
  phone: string;
  alternatePhone: string;
  deliveryMethod: "courier" | "express_rider" | "pickup";
  shippingCounty: string;
  shippingTown: string;
  deliveryAddress: string;
  deliveryNote: string;
};

const EMPTY_CHECKOUT: CheckoutFields = {
  contactName: "",
  contactEmail: "",
  phone: "",
  alternatePhone: "",
  deliveryMethod: "courier",
  shippingCounty: "",
  shippingTown: "",
  deliveryAddress: "",
  deliveryNote: "",
};

function Marketplace() {
  const [section, setSection] = useState<"shop" | "quote" | "track">("shop");
  const [cart, setCart] = useState<Cart>({});
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [checkout, setCheckout] = useState<CheckoutFields>(EMPTY_CHECKOUT);
  const [orderNumber, setOrderNumber] = useState("");
  const [orderPhone, setOrderPhone] = useState("");
  const [rfqNumber, setRfqNumber] = useState("");
  const [rfqPhone, setRfqPhone] = useState("");
  const [rfqItems, setRfqItems] = useState<RfqItem[]>([]);
  const [boqUpload, setBoqUpload] = useState<{
    fileName: string;
    contentType:
      | "application/pdf"
      | "application/vnd.ms-excel"
      | "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      | "application/msword"
      | "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    base64Data: string;
  } | null>(null);
  const [boqError, setBoqError] = useState("");
  const [rfqFields, setRfqFields] = useState({
    contactName: "",
    companyName: "",
    email: "",
    phone: "",
    shippingCounty: "",
    shippingTown: "",
    deliveryAddress: "",
    deliveryNote: "",
    projectSummary: "",
  });
  const {
    data: catalog,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["public-device-shop-catalog"],
    queryFn: () => getPublicDeviceShopCatalog(),
    staleTime: 60_000,
  });
  const products = useMemo(() => catalog?.products ?? [], [catalog?.products]);
  const cartItems = useMemo(
    () =>
      products.flatMap((product) =>
        cart[product.id] ? [{ product, quantity: cart[product.id] }] : [],
      ),
    [cart, products],
  );
  const cartTotal = cartItems.reduce(
    (total, item) => total + item.product.price_kes * item.quantity,
    0,
  );
  const filteredProducts = products.filter((product) => {
    if (category !== "all" && product.category !== category) return false;
    const query = search.trim().toLowerCase();
    return (
      !query ||
      [product.name, product.sku, product.description].some((value) =>
        value.toLowerCase().includes(query),
      )
    );
  });
  const orderTrack = useMutation({
    mutationFn: (lookup: { orderNumber: string; phone: string }) =>
      trackPublicDeviceShopOrder({ data: lookup }),
  });
  const rfqLookup = useMutation({
    mutationFn: (lookup: { rfqNumber: string; phone: string }) =>
      getPublicDeviceShopRfq({ data: lookup }),
  });
  const checkoutMutation = useMutation({
    mutationFn: () =>
      placePublicDeviceShopOrder({
        data: {
          ...checkout,
          items: cartItems.map(({ product, quantity }) => ({
            productId: product.id,
            quantity,
          })),
        },
      }),
    onSuccess: (result) => {
      setOrderNumber(result.orderNumber);
      setOrderPhone(checkout.phone);
      setCart({});
      setSection("track");
      orderTrack.mutate({ orderNumber: result.orderNumber, phone: checkout.phone });
    },
  });
  const rfqSubmit = useMutation({
    mutationFn: () =>
      submitPublicDeviceShopRfq({
        data: {
          ...rfqFields,
          requestedItems: rfqItems
            .filter((item) => item.description.trim())
            .map((item) => ({
              description: item.description,
              quantity: Number(item.quantity),
              ...(item.productId ? { productId: item.productId } : {}),
            })),
          boqUpload,
        },
      }),
    onSuccess: (result) => {
      setRfqNumber(result.rfqNumber);
      setRfqPhone(rfqFields.phone);
      setSection("track");
      rfqLookup.mutate({ rfqNumber: result.rfqNumber, phone: rfqFields.phone });
    },
  });
  const rfqRespond = useMutation({
    mutationFn: (accept: boolean) =>
      respondPublicDeviceShopRfq({
        data: { rfqNumber, phone: rfqPhone, accept },
      }),
    onSuccess: () => rfqLookup.mutate({ rfqNumber, phone: rfqPhone }),
  });
  const retryPayment = useMutation({
    mutationFn: () => retryPublicDeviceShopPayment({ data: { orderNumber, phone: orderPhone } }),
  });

  const changeCart = (productId: string, delta: number) => {
    setCart((current) => {
      const next = Math.max(0, Math.min(20, (current[productId] ?? 0) + delta));
      const updated = { ...current };
      if (next === 0) delete updated[productId];
      else updated[productId] = next;
      return updated;
    });
  };
  const addRfqItem = (productId = "") => {
    const product = products.find((candidate) => candidate.id === productId);
    setRfqItems((current) => [
      ...current,
      {
        description: product?.name ?? "",
        quantity: "1",
        productId: product?.id ?? "",
      },
    ]);
  };
  const handleBoqFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setBoqUpload(null);
      setBoqError("Choose a file smaller than 3 MB.");
      return;
    }
    const allowedContentTypes = [
      "application/pdf",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ] as const;
    const mimeByExtension: Record<string, (typeof allowedContentTypes)[number]> = {
      pdf: "application/pdf",
      xls: "application/vnd.ms-excel",
      xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      doc: "application/msword",
      docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    };
    const extensionMime = mimeByExtension[file.name.toLowerCase().split(".").pop() ?? ""];
    const contentType =
      allowedContentTypes.find((value) => value === file.type) ??
      (file.type === "" || file.type === "application/octet-stream" ? extensionMime : undefined);
    if (!contentType) {
      setBoqUpload(null);
      setBoqError("Choose a PDF, Excel, or Word file.");
      return;
    }
    setBoqError("");
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      const base64Data = dataUrl.split(",")[1];
      if (base64Data) setBoqUpload({ fileName: file.name, contentType, base64Data });
    };
    reader.onerror = () => setBoqError("Could not read the selected BOQ file.");
    reader.readAsDataURL(file);
  };
  const submitCheckout = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    checkoutMutation.mutate();
  };
  const submitRfqForm = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    rfqSubmit.mutate();
  };
  const submitTracking = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    orderTrack.mutate({ orderNumber, phone: orderPhone });
  };
  const submitRfqLookup = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    rfqLookup.mutate({ rfqNumber, phone: rfqPhone });
  };
  const addCartItemsToRfq = () => {
    setRfqItems(
      cartItems.map(({ product, quantity }) => ({
        description: product.name,
        quantity: String(quantity),
        productId: product.id,
      })),
    );
    setSection("quote");
  };

  return (
    <div className="min-h-screen bg-[#f7f8f6] text-[#12211e]">
      <header className="border-b border-[#e5e9e4] bg-white/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8 lg:px-12">
          <div className="flex items-center gap-4">
            <Link to="/" aria-label="Back to NetGrid home" className="rounded-md">
              <Brand />
            </Link>
            <span className="hidden h-7 border-l border-[#dce4dd] sm:block" />
            <span className="hidden text-sm font-medium text-[#52615d] sm:inline">
              Network equipment
            </span>
          </div>
          <nav className="flex items-center gap-2" aria-label="Marketplace">
            <Button
              variant={section === "shop" ? "default" : "ghost"}
              size="sm"
              onClick={() => setSection("shop")}
              className={section === "shop" ? "rounded-full bg-[#153c32] hover:bg-[#205747]" : ""}
            >
              <ShoppingBag className="mr-1.5 h-4 w-4" />
              Shop
            </Button>
            <Button
              variant={section === "quote" ? "default" : "ghost"}
              size="sm"
              onClick={() => setSection("quote")}
              className={section === "quote" ? "rounded-full bg-[#153c32] hover:bg-[#205747]" : ""}
            >
              <FileText className="mr-1.5 h-4 w-4" />
              Request quote
            </Button>
            <Button
              variant={section === "track" ? "default" : "ghost"}
              size="sm"
              onClick={() => setSection("track")}
              className={section === "track" ? "rounded-full bg-[#153c32] hover:bg-[#205747]" : ""}
            >
              <PackageCheck className="mr-1.5 h-4 w-4" />
              Track
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-12 lg:py-12">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-1 text-sm text-[#62716b] hover:text-[#153c32]"
            >
              <ArrowLeft className="h-4 w-4" />
              NetGrid home
            </Link>
            <p className="mt-5 text-xs font-semibold tracking-[0.16em] text-[#54836a]">
              NETGRID EQUIPMENT
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#142b26] sm:text-4xl">
              Equip your network.
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#68756f]">
              Purchase available hardware with guest checkout, or request a tailored quotation for a
              larger rollout. Orders are paid securely through M-Pesa.
            </p>
          </div>
          {section === "shop" && (
            <div className="flex items-center gap-2 rounded-xl border border-[#dce4dd] bg-white px-4 py-2.5 text-sm">
              <ShoppingBag className="h-4 w-4 text-[#397353]" />
              <span>{cartItems.reduce((sum, item) => sum + item.quantity, 0)} items</span>
              <span className="font-semibold">{formatShopKes(cartTotal)}</span>
            </div>
          )}
        </div>

        {section === "shop" && (
          <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
            <section>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  <CategoryButton active={category === "all"} onClick={() => setCategory("all")}>
                    All
                  </CategoryButton>
                  {SHOP_CATEGORY_ORDER.filter((value) =>
                    products.some((product) => product.category === value),
                  ).map((value) => (
                    <CategoryButton
                      key={value}
                      active={category === value}
                      onClick={() => setCategory(value)}
                    >
                      {SHOP_CATEGORY_LABELS[value]}
                    </CategoryButton>
                  ))}
                </div>
                <div className="relative w-full sm:max-w-xs">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#74837d]" />
                  <Input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search equipment"
                    aria-label="Search equipment"
                    className="rounded-full border-[#dce4dd] bg-white pl-9"
                  />
                </div>
              </div>
              {error ? (
                <div className="rounded-2xl border bg-white p-8 text-center">
                  <p className="font-medium">The equipment catalogue could not be loaded.</p>
                  <Button className="mt-3" variant="outline" onClick={() => void refetch()}>
                    Try again
                  </Button>
                </div>
              ) : isLoading ? (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {[0, 1, 2].map((item) => (
                    <div key={item} className="h-72 animate-pulse rounded-2xl border bg-white" />
                  ))}
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="rounded-2xl border border-dashed bg-white p-10 text-center">
                  <PackageCheck className="mx-auto h-8 w-8 text-[#54836a]" />
                  <h2 className="mt-3 font-semibold">No products match this view</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Try another search, or send us a request for the equipment you need.
                  </p>
                  <Button className="mt-4" onClick={() => setSection("quote")}>
                    Request a quote
                  </Button>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {filteredProducts.map((product) => (
                    <article
                      key={product.id}
                      className="flex flex-col rounded-2xl border bg-white p-4"
                    >
                      <div className="relative">
                        <ShopProductThumbnail
                          name={product.name}
                          category={product.category}
                          imageUrl={product.image_url}
                          className="h-44 w-full"
                        />
                        <Badge
                          className="absolute right-2 top-2 bg-white/95 text-[#355346]"
                          variant="outline"
                        >
                          {SHOP_CATEGORY_LABELS[product.category] ?? "Equipment"}
                        </Badge>
                      </div>
                      <div className="mt-4 flex-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#74837d]">
                          {product.sku}
                        </p>
                        <h2 className="mt-1 font-display text-lg font-semibold">{product.name}</h2>
                        {product.description && (
                          <p className="mt-1 line-clamp-3 text-sm leading-5 text-[#68756f]">
                            {product.description}
                          </p>
                        )}
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t pt-4">
                        <div>
                          <p className="font-semibold">{formatShopKes(product.price_kes)}</p>
                          <p className="text-xs text-[#68756f]">
                            {product.available_stock} available
                          </p>
                        </div>
                        {product.available_stock > 0 ? (
                          <div className="flex items-center gap-2">
                            {cart[product.id] ? (
                              <>
                                <Button
                                  variant="outline"
                                  size="icon"
                                  aria-label={`Remove one ${product.name}`}
                                  onClick={() => changeCart(product.id, -1)}
                                >
                                  <Minus className="h-4 w-4" />
                                </Button>
                                <span className="min-w-5 text-center text-sm font-semibold">
                                  {cart[product.id]}
                                </span>
                                <Button
                                  variant="outline"
                                  size="icon"
                                  aria-label={`Add one ${product.name}`}
                                  disabled={
                                    cart[product.id] >= Math.min(20, product.available_stock)
                                  }
                                  onClick={() => changeCart(product.id, 1)}
                                >
                                  <Plus className="h-4 w-4" />
                                </Button>
                              </>
                            ) : (
                              <Button
                                size="sm"
                                className="rounded-full bg-[#153c32] hover:bg-[#205747]"
                                onClick={() => changeCart(product.id, 1)}
                              >
                                Add to cart
                              </Button>
                            )}
                          </div>
                        ) : (
                          <Badge variant="secondary">Out of stock</Badge>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <aside className="space-y-4 rounded-2xl border bg-white p-5 lg:sticky lg:top-6">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">Your order</h2>
                <Badge variant="secondary">
                  {cartItems.reduce((sum, item) => sum + item.quantity, 0)} items
                </Badge>
              </div>
              {cartItems.length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">
                  Add products to start checkout.
                </p>
              ) : (
                <>
                  <ul className="space-y-3">
                    {cartItems.map(({ product, quantity }) => (
                      <li key={product.id} className="flex justify-between gap-3 text-sm">
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{product.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {quantity} × {formatShopKes(product.price_kes)}
                          </span>
                        </span>
                        <span className="shrink-0">
                          {formatShopKes(quantity * product.price_kes)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="border-t pt-3">
                    <div className="flex justify-between font-semibold">
                      <span>Estimated total</span>
                      <span>{formatShopKes(cartTotal)}</span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Delivery charges, if any, are confirmed before dispatch.
                    </p>
                  </div>
                  <Button
                    className="w-full rounded-full bg-[#153c32] hover:bg-[#205747]"
                    onClick={() =>
                      document
                        .getElementById("checkout-form")
                        ?.scrollIntoView({ behavior: "smooth" })
                    }
                  >
                    Continue to checkout <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={addCartItemsToRfq}
                  >
                    Request a quote instead
                  </Button>

                  <form
                    id="checkout-form"
                    onSubmit={submitCheckout}
                    className="space-y-3 border-t pt-4"
                  >
                    <h3 className="font-medium">Contact & delivery</h3>
                    <Field label="Full name">
                      <Input
                        required
                        maxLength={120}
                        value={checkout.contactName}
                        onChange={(e) => setCheckout({ ...checkout, contactName: e.target.value })}
                      />
                    </Field>
                    <Field label="Email">
                      <Input
                        required
                        type="email"
                        maxLength={254}
                        value={checkout.contactEmail}
                        onChange={(e) => setCheckout({ ...checkout, contactEmail: e.target.value })}
                      />
                    </Field>
                    <div className="grid grid-cols-2 gap-2">
                      <Field label="M-Pesa phone">
                        <Input
                          required
                          type="tel"
                          value={checkout.phone}
                          onChange={(e) => setCheckout({ ...checkout, phone: e.target.value })}
                          placeholder="07…"
                        />
                      </Field>
                      <Field label="Alternate phone">
                        <Input
                          type="tel"
                          value={checkout.alternatePhone}
                          onChange={(e) =>
                            setCheckout({ ...checkout, alternatePhone: e.target.value })
                          }
                        />
                      </Field>
                    </div>
                    <Field label="Delivery method">
                      <select
                        className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
                        value={checkout.deliveryMethod}
                        onChange={(e) =>
                          setCheckout({
                            ...checkout,
                            deliveryMethod: e.target.value as CheckoutFields["deliveryMethod"],
                          })
                        }
                      >
                        {SHOP_DELIVERY_METHODS.map((method) => (
                          <option key={method.value} value={method.value}>
                            {method.label}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <div className="grid grid-cols-2 gap-2">
                      <Field label="County">
                        <Input
                          maxLength={80}
                          value={checkout.shippingCounty}
                          onChange={(e) =>
                            setCheckout({ ...checkout, shippingCounty: e.target.value })
                          }
                        />
                      </Field>
                      <Field label="Town">
                        <Input
                          maxLength={80}
                          value={checkout.shippingTown}
                          onChange={(e) =>
                            setCheckout({ ...checkout, shippingTown: e.target.value })
                          }
                        />
                      </Field>
                    </div>
                    <Field label="Street / building / pickup details">
                      <Input
                        required
                        minLength={5}
                        maxLength={500}
                        value={checkout.deliveryAddress}
                        onChange={(e) =>
                          setCheckout({ ...checkout, deliveryAddress: e.target.value })
                        }
                      />
                    </Field>
                    <Field label="Delivery note (optional)">
                      <Textarea
                        rows={2}
                        maxLength={1000}
                        value={checkout.deliveryNote}
                        onChange={(e) => setCheckout({ ...checkout, deliveryNote: e.target.value })}
                      />
                    </Field>
                    {checkoutMutation.error && (
                      <ErrorText>{checkoutMutation.error.message}</ErrorText>
                    )}
                    <Button
                      type="submit"
                      className="w-full rounded-full bg-[#153c32] hover:bg-[#205747]"
                      disabled={checkoutMutation.isPending || cartItems.length === 0}
                    >
                      {checkoutMutation.isPending ? (
                        <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <MapPin className="mr-2 h-4 w-4" />
                      )}
                      Place order · {formatShopKes(cartTotal)}
                    </Button>
                    <p className="text-center text-xs text-muted-foreground">
                      An M-Pesa prompt will be sent to your phone. Keep your order reference to
                      track delivery.
                    </p>
                  </form>
                </>
              )}
            </aside>
          </div>
        )}

        {section === "quote" && (
          <div className="grid items-start gap-6 lg:grid-cols-[0.8fr_1.2fr]">
            <section className="rounded-2xl border bg-white p-5 sm:p-7">
              <Badge variant="secondary" className="gap-1.5">
                <FileText className="h-3.5 w-3.5" />
                Custom equipment request
              </Badge>
              <h2 className="mt-4 font-display text-2xl font-semibold">Request a quotation</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Tell us about your deployment. We will prepare pricing and availability for your
                requested hardware.
              </p>
              <div className="mt-6 space-y-3">
                {rfqItems.map((item, index) => (
                  <div
                    key={`rfq-item-${index}`}
                    className="grid gap-2 rounded-xl border p-3 sm:grid-cols-[1fr_100px_40px]"
                  >
                    <div className="space-y-2">
                      <select
                        aria-label="Choose catalogue product for quote"
                        className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
                        value={item.productId}
                        onChange={(event) => {
                          const product = products.find(
                            (candidate) => candidate.id === event.target.value,
                          );
                          setRfqItems((current) =>
                            current.map((line, i) =>
                              i === index
                                ? {
                                    ...line,
                                    productId: product?.id ?? "",
                                    description: product?.name ?? line.description,
                                  }
                                : line,
                            ),
                          );
                        }}
                      >
                        <option value="">Custom / other item</option>
                        {products.map((product) => (
                          <option key={product.id} value={product.id}>
                            {product.name}
                          </option>
                        ))}
                      </select>
                      <Input
                        required
                        maxLength={500}
                        placeholder="Item or equipment description"
                        value={item.description}
                        onChange={(event) =>
                          setRfqItems((current) =>
                            current.map((line, i) =>
                              i === index ? { ...line, description: event.target.value } : line,
                            ),
                          )
                        }
                      />
                    </div>
                    <Input
                      aria-label="Requested quantity"
                      type="number"
                      min={1}
                      max={100000}
                      value={item.quantity}
                      onChange={(event) =>
                        setRfqItems((current) =>
                          current.map((line, i) =>
                            i === index ? { ...line, quantity: event.target.value } : line,
                          ),
                        )
                      }
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label="Remove item"
                      onClick={() =>
                        setRfqItems((current) => current.filter((_, i) => i !== index))
                      }
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" onClick={() => addRfqItem()}>
                    <Plus className="mr-2 h-4 w-4" /> Add custom item
                  </Button>
                  {products.length > 0 && (
                    <select
                      aria-label="Add catalogue item to request"
                      className="h-10 rounded-lg border border-input bg-card px-3 text-sm"
                      value=""
                      onChange={(event) => {
                        if (event.target.value) addRfqItem(event.target.value);
                      }}
                    >
                      <option value="">Add catalogue item…</option>
                      {products.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            </section>
            <form
              onSubmit={submitRfqForm}
              className="space-y-4 rounded-2xl border bg-white p-5 sm:p-7"
            >
              <h3 className="font-semibold">Project and delivery details</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Contact name">
                  <Input
                    required
                    maxLength={120}
                    value={rfqFields.contactName}
                    onChange={(e) => setRfqFields({ ...rfqFields, contactName: e.target.value })}
                  />
                </Field>
                <Field label="Company / ISP name">
                  <Input
                    maxLength={160}
                    value={rfqFields.companyName}
                    onChange={(e) => setRfqFields({ ...rfqFields, companyName: e.target.value })}
                  />
                </Field>
                <Field label="Email">
                  <Input
                    required
                    type="email"
                    maxLength={254}
                    value={rfqFields.email}
                    onChange={(e) => setRfqFields({ ...rfqFields, email: e.target.value })}
                  />
                </Field>
                <Field label="Phone number">
                  <Input
                    required
                    type="tel"
                    value={rfqFields.phone}
                    onChange={(e) => setRfqFields({ ...rfqFields, phone: e.target.value })}
                  />
                </Field>
                <Field label="County">
                  <Input
                    maxLength={80}
                    value={rfqFields.shippingCounty}
                    onChange={(e) => setRfqFields({ ...rfqFields, shippingCounty: e.target.value })}
                  />
                </Field>
                <Field label="Town">
                  <Input
                    maxLength={80}
                    value={rfqFields.shippingTown}
                    onChange={(e) => setRfqFields({ ...rfqFields, shippingTown: e.target.value })}
                  />
                </Field>
              </div>
              <Field label="Delivery address (optional)">
                <Input
                  maxLength={500}
                  value={rfqFields.deliveryAddress}
                  onChange={(e) => setRfqFields({ ...rfqFields, deliveryAddress: e.target.value })}
                />
              </Field>
              <Field label="Project summary">
                <Textarea
                  required
                  minLength={20}
                  maxLength={3000}
                  rows={4}
                  value={rfqFields.projectSummary}
                  onChange={(e) => setRfqFields({ ...rfqFields, projectSummary: e.target.value })}
                  placeholder="Describe the sites, rollout size, compatibility, and target delivery window."
                />
              </Field>
              <Field label="Delivery notes (optional)">
                <Textarea
                  rows={2}
                  maxLength={1000}
                  value={rfqFields.deliveryNote}
                  onChange={(e) => setRfqFields({ ...rfqFields, deliveryNote: e.target.value })}
                />
              </Field>
              <div className="rounded-xl border border-dashed p-4">
                <label className="block text-sm font-medium" htmlFor="boq-upload">
                  Bill of quantities (optional)
                </label>
                <p className="mt-1 text-xs text-muted-foreground">
                  PDF, Excel or Word · up to 3 MB
                </p>
                <input
                  id="boq-upload"
                  className="mt-3 block w-full text-sm"
                  type="file"
                  accept=".pdf,.xls,.xlsx,.doc,.docx,application/pdf,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={(event) => void handleBoqFile(event.target.files?.[0])}
                />
                {boqUpload && (
                  <p className="mt-2 text-xs text-[#397353]">Attached: {boqUpload.fileName}</p>
                )}
                {boqError && (
                  <p role="alert" className="mt-2 text-xs text-destructive">
                    {boqError}
                  </p>
                )}
              </div>
              {rfqSubmit.error && <ErrorText>{rfqSubmit.error.message}</ErrorText>}
              <Button
                type="submit"
                className="w-full rounded-full bg-[#153c32] hover:bg-[#205747]"
                disabled={rfqSubmit.isPending}
              >
                {rfqSubmit.isPending && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
                Submit quotation request
              </Button>
              <p className="text-xs text-muted-foreground">
                Add at least one requested item or attach a BOQ.
              </p>
            </form>
          </div>
        )}

        {section === "track" && (
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <section className="space-y-4 rounded-2xl border bg-white p-5 sm:p-7">
              <div>
                <Badge variant="secondary" className="gap-1.5">
                  <Truck className="h-3.5 w-3.5" /> Order tracking
                </Badge>
                <h2 className="mt-3 font-display text-2xl font-semibold">Find your order</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Use your order reference and checkout phone.
                </p>
              </div>
              <form className="space-y-3" onSubmit={submitTracking}>
                <Field label="Order reference">
                  <Input
                    required
                    value={orderNumber}
                    onChange={(event) => setOrderNumber(event.target.value)}
                    placeholder="DS-…"
                  />
                </Field>
                <Field label="Phone number">
                  <Input
                    required
                    type="tel"
                    value={orderPhone}
                    onChange={(event) => setOrderPhone(event.target.value)}
                  />
                </Field>
                {orderTrack.error && <ErrorText>{orderTrack.error.message}</ErrorText>}
                <Button type="submit" disabled={orderTrack.isPending}>
                  {orderTrack.isPending && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
                  Track order
                </Button>
              </form>
              {orderTrack.data && (
                <OrderResult
                  order={orderTrack.data}
                  onRetryPayment={() => retryPayment.mutate()}
                  retryPending={retryPayment.isPending}
                  retryError={retryPayment.error?.message}
                  retrySuccess={retryPayment.isSuccess}
                />
              )}
            </section>

            <section className="space-y-4 rounded-2xl border bg-white p-5 sm:p-7">
              <div>
                <Badge variant="secondary" className="gap-1.5">
                  <FileText className="h-3.5 w-3.5" /> Quote tracking
                </Badge>
                <h2 className="mt-3 font-display text-2xl font-semibold">Review a quotation</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Enter the RFQ reference and phone number used on the request.
                </p>
              </div>
              <form className="space-y-3" onSubmit={submitRfqLookup}>
                <Field label="RFQ reference">
                  <Input
                    required
                    value={rfqNumber}
                    onChange={(event) => setRfqNumber(event.target.value)}
                    placeholder="RFQ-…"
                  />
                </Field>
                <Field label="Phone number">
                  <Input
                    required
                    type="tel"
                    value={rfqPhone}
                    onChange={(event) => setRfqPhone(event.target.value)}
                  />
                </Field>
                {rfqLookup.error && <ErrorText>{rfqLookup.error.message}</ErrorText>}
                <Button type="submit" variant="outline" disabled={rfqLookup.isPending}>
                  {rfqLookup.isPending && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
                  View request
                </Button>
              </form>
              {rfqLookup.data && (
                <RfqResult
                  rfq={rfqLookup.data}
                  onRespond={(accept) => rfqRespond.mutate(accept)}
                  busy={rfqRespond.isPending}
                  responseError={rfqRespond.error?.message}
                  paymentPromptStarted={rfqRespond.data?.paymentPromptStarted}
                />
              )}
            </section>
          </div>
        )}
      </main>
      <footer className="border-t border-[#e5e9e4] bg-white px-5 py-6 text-center text-xs text-muted-foreground">
        NetGrid Network Equipment · Secure M-Pesa checkout · Customer support available through your
        order reference
      </footer>
    </div>
  );
}

function CategoryButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
        active ? "bg-[#153c32] text-white" : "border border-[#dce4dd] bg-white text-[#485953]"
      }`}
    >
      {children}
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5 text-sm">
      <span className="font-medium">{label}</span>
      {children}
    </label>
  );
}

function ErrorText({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
    >
      {children}
    </p>
  );
}

function OrderResult({
  order,
  onRetryPayment,
  retryPending,
  retryError,
  retrySuccess,
}: {
  order: Awaited<ReturnType<typeof trackPublicDeviceShopOrder>>;
  onRetryPayment: () => void;
  retryPending: boolean;
  retryError?: string;
  retrySuccess: boolean;
}) {
  return (
    <div className="rounded-xl border bg-muted/10 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">Order reference</p>
          <p className="font-semibold">{order.order_number}</p>
        </div>
        <Badge variant="secondary">{SHOP_ORDER_STATUS_LABELS[order.status] ?? order.status}</Badge>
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
      <div className="mt-4 space-y-2 border-t pt-3 text-sm">
        {order.items.map((item) => (
          <div key={item.id} className="flex justify-between gap-3">
            <span>
              {item.quantity} × {item.product_name}
            </span>
            <span>{formatShopKes(item.line_total_kes)}</span>
          </div>
        ))}
        <div className="flex justify-between border-t pt-2 font-semibold">
          <span>Total</span>
          <span>{formatShopKes(order.total_kes)}</span>
        </div>
        <p className="text-xs text-muted-foreground">
          Deliver to{" "}
          {[order.delivery_address, order.shipping_town, order.shipping_county]
            .filter(Boolean)
            .join(", ")}
        </p>
      </div>
      {order.status === "pending_payment" && order.payment_status !== "completed" && (
        <div className="mt-4">
          <Button size="sm" variant="outline" onClick={onRetryPayment} disabled={retryPending}>
            {retryPending ? (
              <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <ArrowRight className="mr-2 h-4 w-4" />
            )}
            Retry M-Pesa prompt
          </Button>
          {retrySuccess && (
            <p className="mt-2 text-xs text-[#397353]">Prompt sent. Check your phone.</p>
          )}
          {retryError && <ErrorText>{retryError}</ErrorText>}
        </div>
      )}
    </div>
  );
}

function RfqResult({
  rfq,
  onRespond,
  busy,
  responseError,
  paymentPromptStarted,
}: {
  rfq: Awaited<ReturnType<typeof getPublicDeviceShopRfq>>;
  onRespond: (accept: boolean) => void;
  busy: boolean;
  responseError?: string;
  paymentPromptStarted?: boolean;
}) {
  const quoteExpired =
    rfq.quoteValidUntil !== null &&
    Date.now() > new Date(`${rfq.quoteValidUntil}T23:59:59+03:00`).getTime();
  const awaitingDecision = rfq.status === "sent_to_customer" && !quoteExpired;
  return (
    <div className="rounded-xl border bg-muted/10 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">Request reference</p>
          <p className="font-semibold">{rfq.rfqNumber}</p>
        </div>
        <Badge variant="secondary">{rfq.status.replaceAll("_", " ")}</Badge>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">{rfq.projectSummary}</p>
      {rfq.quoteItems.length > 0 && (
        <div className="mt-4 space-y-2 border-t pt-3">
          <h3 className="text-sm font-medium">Quotation · valid until {rfq.quoteValidUntil}</h3>
          {rfq.quoteItems.map((item) => (
            <div key={item.id} className="flex justify-between gap-3 text-sm">
              <span>
                {item.quantity} × {item.description}
              </span>
              <span>{formatShopKes(item.line_total_kes + item.tax_kes)}</span>
            </div>
          ))}
          <p className="text-xs text-muted-foreground">
            Delivery {formatShopKes(rfq.quoteShippingKes ?? 0)} · Tax{" "}
            {formatShopKes(rfq.quoteTaxKes ?? 0)}
          </p>
          {rfq.quoteTerms && (
            <p className="whitespace-pre-wrap text-sm text-muted-foreground">{rfq.quoteTerms}</p>
          )}
          {quoteExpired && (
            <p role="status" className="mt-3 text-sm text-amber-700">
              This quotation has expired. Contact the platform team for an updated offer.
            </p>
          )}
          <div className="flex justify-between border-t pt-2 font-semibold">
            <span>Total</span>
            <span>{formatShopKes(rfq.quoteTotalKes ?? 0)}</span>
          </div>
        </div>
      )}
      {rfq.order && (
        <div className="mt-4 rounded-lg border bg-white p-3 text-sm">
          <p>
            Order <strong>{rfq.order.order_number}</strong> ·{" "}
            {SHOP_ORDER_STATUS_LABELS[rfq.order.status] ?? rfq.order.status}
          </p>
          {rfq.order.status === "awaiting_supplier" && (
            <p className="mt-1 text-xs text-muted-foreground">
              We are confirming supplier availability before requesting payment.
            </p>
          )}
          {rfq.order.status === "pending_payment" && (
            <p className="mt-1 text-xs text-muted-foreground">
              {paymentPromptStarted
                ? "Check your phone for the M-Pesa prompt."
                : "Use order tracking to retry the payment prompt."}
            </p>
          )}
        </div>
      )}
      {awaitingDecision && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" disabled={busy} onClick={() => onRespond(true)}>
            {busy && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
            Accept quotation
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => onRespond(false)}>
            Decline
          </Button>
        </div>
      )}
      {responseError && (
        <div className="mt-3">
          <ErrorText>{responseError}</ErrorText>
        </div>
      )}
      {rfq.requestedItems.length > 0 && (
        <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">
          Requested:{" "}
          {rfq.requestedItems
            .map((item) => `${item.quantity} × ${item.requested_description}`)
            .join(", ")}
        </p>
      )}
    </div>
  );
}
