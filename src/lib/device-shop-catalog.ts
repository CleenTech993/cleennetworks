import { Cable, Package, Router, Wifi } from "lucide-react";

export type ShopCategory = "router" | "ont" | "access_point" | "switch" | "cable" | "other";
export type ShopDeliveryMethod = "courier" | "express_rider" | "pickup";

export interface PublicShopProduct {
  id: string;
  sku: string;
  category: string;
  name: string;
  description: string;
  image_url: string | null;
  price_kes: number;
  available_stock: number;
}

export interface ShopProductStockRow {
  id: string;
  sku: string;
  category: string;
  name: string;
  description: string;
  image_url: string | null;
  price_kes: number;
  stock_on_hand: number;
  stock_reserved: number;
}

export const SHOP_CATEGORY_LABELS: Record<string, string> = {
  router: "Routers",
  ont: "ONTs",
  access_point: "Wi-Fi",
  switch: "Switches",
  cable: "Fiber & tools",
  other: "Other",
};

export const SHOP_CATEGORY_ICONS: Record<string, typeof Router> = {
  router: Router,
  ont: Wifi,
  access_point: Wifi,
  switch: Cable,
  cable: Cable,
  other: Package,
};

export const SHOP_CATEGORY_ORDER: ShopCategory[] = [
  "router",
  "ont",
  "access_point",
  "switch",
  "cable",
  "other",
];

export const SHOP_DELIVERY_METHODS: {
  value: ShopDeliveryMethod;
  label: string;
  detail: string;
}[] = [
  {
    value: "courier",
    label: "Courier delivery",
    detail: "Nationwide parcel dispatch to your town or office",
  },
  {
    value: "express_rider",
    label: "Express city rider",
    detail: "Same-day or next-day rider drop-off in metro zones",
  },
  {
    value: "pickup",
    label: "Platform hub pickup",
    detail: "Collect in person once order is marked ready",
  },
];

export const SHOP_ORDER_STATUS_LABELS: Record<string, string> = {
  pending_payment: "Awaiting payment",
  payment_review: "Payment review",
  paid: "Paid",
  processing: "Preparing",
  awaiting_supplier: "Awaiting supplier",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const ORDER_TRACKING_STEPS = [
  { key: "placed", label: "Order placed" },
  { key: "paid", label: "Payment confirmed" },
  { key: "processing", label: "Preparing" },
  { key: "shipped", label: "Shipped" },
  { key: "delivered", label: "Delivered" },
] as const;

/** Maps an order status to the 0-based active index in ORDER_TRACKING_STEPS, or -1 if cancelled. */
export function getOrderTrackingStep(status: string): number {
  switch (status) {
    case "pending_payment":
    case "payment_review":
      return 0;
    case "paid":
      return 1;
    case "processing":
      return 2;
    case "shipped":
      return 3;
    case "delivered":
      return 4;
    default:
      return -1;
  }
}

/** Validates product image URLs (HTTPS URLs, local /api/public/shop-image paths, or compressed image data URLs). */
export function isSafeShopImageUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.length > 750_000) return false;
  if (trimmed.startsWith("/api/public/shop-image?")) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

/** Formats Kenyan Shilling amounts consistently across storefront and console views. */
export function formatShopKes(amount: number): string {
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 0,
  }).format(amount);
}

/** Formats county, town, and street address into one readable line. */
export function formatShippingDestination(order: {
  shipping_county?: string | null;
  shipping_town?: string | null;
  delivery_address: string;
}): string {
  const area = [order.shipping_town?.trim(), order.shipping_county?.trim()]
    .filter(Boolean)
    .join(", ");
  return area ? `${order.delivery_address} (${area})` : order.delivery_address;
}

/** Projects internal product stock rows into safe public storefront records. */
export function mapPublicShopProducts(rows: readonly ShopProductStockRow[]): PublicShopProduct[] {
  return rows.map((product) => ({
    id: product.id,
    sku: product.sku,
    category: product.category,
    name: product.name,
    description: product.description,
    image_url: product.image_url ?? null,
    price_kes: product.price_kes,
    available_stock: Math.max(0, product.stock_on_hand - product.stock_reserved),
  }));
}
