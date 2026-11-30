import { randomBytes } from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { normalizePhone } from "@/lib/mpesa.server";
import { requireSupabaseAal2 } from "@/lib/require-aal2";
import { startPlatformDarajaStkPush } from "@/lib/daraja.server";
import { loadPlatformServiceSecrets } from "@/lib/platform-service-secrets.server";
import type { Tables } from "@/integrations/supabase/types";

const ProductCategories = ["router", "ont", "access_point", "switch", "cable", "other"] as const;
const ProductSchema = z.object({
  id: z.string().uuid().optional(),
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9._-]{1,48}$/),
  category: z.enum(ProductCategories),
  name: z.string().trim().min(1).max(140),
  description: z.string().trim().max(1200).default(""),
  priceKes: z.number().int().min(1).max(1_000_000),
  stockOnHand: z.number().int().min(0).max(100_000),
  active: z.boolean(),
});
const PlaceOrderSchema = z.object({
  contactName: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(7).max(30),
  deliveryAddress: z.string().trim().min(5).max(500),
  deliveryNote: z.string().trim().max(1000).default(""),
  items: z
    .array(z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1).max(20) }))
    .min(1)
    .max(50),
});

async function requireShopTenantAdmin(userId: string): Promise<string> {
  const { data: profile, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("tenant_id")
    .eq("id", userId)
    .single();
  if (profileError) throw profileError;
  if (!profile.tenant_id) throw new Error("Tenant administrator access is required.");

  const { data: role, error: roleError } = await supabaseAdmin
    .from("user_roles")
    .select("user_id")
    .eq("user_id", userId)
    .eq("tenant_id", profile.tenant_id)
    .eq("role", "tenant_admin")
    .limit(1)
    .maybeSingle();
  if (roleError) throw roleError;
  if (!role) throw new Error("Only tenant administrators can order network equipment.");
  return profile.tenant_id;
}

async function requireShopSuperAdmin(userId: string): Promise<void> {
  const { data, error } = await supabaseAdmin
    .from("user_roles")
    .select("user_id")
    .eq("user_id", userId)
    .eq("role", "super_admin")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Only platform admins can manage the device shop.");
}

async function startShopOrderPayment(
  order: {
    id: string;
    order_number: string;
    phone: string;
    total_kes: number;
  },
  phoneInput: string,
): Promise<void> {
  const phone = normalizePhone(phoneInput);
  if (!/^254[17]\d{8}$/.test(phone)) throw new Error("Enter a valid Kenyan M-Pesa number.");

  const [secrets, configResult] = await Promise.all([
    loadPlatformServiceSecrets(),
    supabaseAdmin
      .from("platform_mpesa_config")
      .select("shortcode,c2b_callback_token")
      .eq("id", 1)
      .maybeSingle(),
  ]);
  if (configResult.error) throw configResult.error;
  const tillShortcode = configResult.data?.shortcode?.trim();
  const appBaseUrl = secrets.APP_BASE_URL?.trim();
  if (!tillShortcode || !/^\d{5,20}$/.test(tillShortcode)) {
    throw new Error("The platform Buy Goods Till is not configured.");
  }
  if (!appBaseUrl) throw new Error("The platform application URL is not configured.");

  const staleBefore = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { error: staleError } = await supabaseAdmin
    .from("platform_shop_stk_payments")
    .update({
      status: "failed",
      result_code: "timeout",
      result_description: "The payment prompt expired.",
      updated_at: new Date().toISOString(),
    })
    .eq("order_id", order.id)
    .eq("status", "pending")
    .lt("created_at", staleBefore);
  if (staleError) throw staleError;

  const { data: pending, error: pendingError } = await supabaseAdmin
    .from("platform_shop_stk_payments")
    .select("id")
    .eq("order_id", order.id)
    .eq("status", "pending")
    .limit(1)
    .maybeSingle();
  if (pendingError) throw pendingError;
  if (pending) throw new Error("A payment prompt is already active. Wait for it to finish.");

  const { data: payment, error: paymentError } = await supabaseAdmin
    .from("platform_shop_stk_payments")
    .insert({
      order_id: order.id,
      phone,
      amount_kes: order.total_kes,
      shortcode: tillShortcode,
      status: "pending",
    })
    .select("id")
    .single();
  if (paymentError?.code === "23505") {
    throw new Error("A payment prompt is already active. Wait for it to finish.");
  }
  if (paymentError) throw paymentError;
  if (!payment) throw new Error("Could not start an M-Pesa payment.");
  const { error: orderPaymentError } = await supabaseAdmin
    .from("platform_shop_orders")
    .update({ payment_status: "pending" })
    .eq("id", order.id)
    .eq("status", "pending_payment");
  if (orderPaymentError) {
    const { error: paymentUpdateError } = await supabaseAdmin
      .from("platform_shop_stk_payments")
      .update({ status: "failed", result_code: "order_update_failed" })
      .eq("id", payment.id);
    if (paymentUpdateError) {
      console.error(
        "Could not clear a shop payment prompt after an order update failure",
        paymentUpdateError,
      );
    }
    throw orderPaymentError;
  }

  const failPayment = async (error: unknown) => {
    const description =
      error instanceof Error ? error.message : "Could not start the M-Pesa prompt.";
    const [{ error: paymentUpdateError }, { error: orderUpdateError }] = await Promise.all([
      supabaseAdmin
        .from("platform_shop_stk_payments")
        .update({
          status: "failed",
          result_code: "start_failed",
          result_description: description.slice(0, 240),
          updated_at: new Date().toISOString(),
        })
        .eq("id", payment.id),
      supabaseAdmin
        .from("platform_shop_orders")
        .update({ payment_status: "failed" })
        .eq("id", order.id)
        .eq("status", "pending_payment"),
    ]);
    if (paymentUpdateError || orderUpdateError) {
      console.error("Could not record a failed device shop STK request", {
        paymentUpdateError,
        orderUpdateError,
      });
    }
  };

  let callbackToken = configResult.data?.c2b_callback_token;
  if (!callbackToken) {
    callbackToken = randomBytes(32).toString("hex");
    const { error } = await supabaseAdmin
      .from("platform_mpesa_config")
      .update({ c2b_callback_token: callbackToken })
      .eq("id", 1);
    if (error) {
      await failPayment(error);
      throw error;
    }
  }

  try {
    const baseUrl = new URL(appBaseUrl);
    if (baseUrl.protocol !== "https:" || baseUrl.username || baseUrl.password) {
      throw new Error("The platform application URL must use HTTPS.");
    }
    const started = await startPlatformDarajaStkPush({
      amount: order.total_kes,
      phone,
      paymentId: payment.id,
      callbackUrl: `${baseUrl.origin}/api/public/mpesa/platform-stk/${callbackToken}`,
      accountReference: `DS${order.id.replace(/-/g, "").slice(0, 10)}`,
      tillShortcode,
      description: "Network device order",
    });
    const { error: updateError } = await supabaseAdmin
      .from("platform_shop_stk_payments")
      .update({
        checkout_request_id: started.checkoutRequestId,
        merchant_request_id: started.merchantRequestId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", payment.id);
    if (updateError) throw updateError;
  } catch (error) {
    await failPayment(error);
    throw error;
  }
}

export const getTenantDeviceShop = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAal2])
  .handler(async ({ context }) => {
    const tenantId = await requireShopTenantAdmin(context.userId);
    const { error: expirationError } = await supabaseAdmin.rpc("expire_platform_shop_orders");
    if (expirationError) throw expirationError;
    const [productsResult, ordersResult] = await Promise.all([
      supabaseAdmin.from("platform_shop_products").select("*").eq("active", true).order("name"),
      supabaseAdmin
        .from("platform_shop_orders")
        .select("*")
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false })
        .limit(30),
    ]);
    if (productsResult.error) throw productsResult.error;
    if (ordersResult.error) throw ordersResult.error;
    const orders = ordersResult.data ?? [];
    const { data: items, error: itemsError } = orders.length
      ? await supabaseAdmin
          .from("platform_shop_order_items")
          .select("*")
          .in(
            "order_id",
            orders.map((order) => order.id),
          )
      : { data: [], error: null };
    if (itemsError) throw itemsError;
    const itemsByOrder = new Map<string, Tables<"platform_shop_order_items">[]>();
    for (const item of items ?? []) {
      const current = itemsByOrder.get(item.order_id) ?? [];
      current.push(item);
      itemsByOrder.set(item.order_id, current);
    }
    return {
      products: (productsResult.data ?? []).map((product) => ({
        ...product,
        available_stock: product.stock_on_hand - product.stock_reserved,
      })),
      orders: orders.map((order) => ({ ...order, items: itemsByOrder.get(order.id) ?? [] })),
    };
  });

export const getSuperAdminDeviceShop = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAal2])
  .handler(async ({ context }) => {
    await requireShopSuperAdmin(context.userId);
    const { error: expirationError } = await supabaseAdmin.rpc("expire_platform_shop_orders");
    if (expirationError) throw expirationError;
    const [productsResult, ordersResult, tenantsResult] = await Promise.all([
      supabaseAdmin.from("platform_shop_products").select("*").order("name"),
      supabaseAdmin
        .from("platform_shop_orders")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200),
      supabaseAdmin.from("tenants").select("id,name,slug"),
    ]);
    if (productsResult.error) throw productsResult.error;
    if (ordersResult.error) throw ordersResult.error;
    if (tenantsResult.error) throw tenantsResult.error;
    const orders = ordersResult.data ?? [];
    const { data: items, error: itemsError } = orders.length
      ? await supabaseAdmin
          .from("platform_shop_order_items")
          .select("*")
          .in(
            "order_id",
            orders.map((order) => order.id),
          )
      : { data: [], error: null };
    if (itemsError) throw itemsError;
    const itemsByOrder = new Map<string, Tables<"platform_shop_order_items">[]>();
    for (const item of items ?? []) {
      const current = itemsByOrder.get(item.order_id) ?? [];
      current.push(item);
      itemsByOrder.set(item.order_id, current);
    }
    const tenantNames = new Map(
      (tenantsResult.data ?? []).map((tenant) => [tenant.id, tenant.name]),
    );
    return {
      products: (productsResult.data ?? []).map((product) => ({
        ...product,
        available_stock: product.stock_on_hand - product.stock_reserved,
      })),
      orders: orders.map((order) => ({
        ...order,
        tenant_name: tenantNames.get(order.tenant_id) ?? "ISP tenant",
        items: itemsByOrder.get(order.id) ?? [],
      })),
    };
  });

export const savePlatformShopProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAal2])
  .validator((input: z.input<typeof ProductSchema>) => ProductSchema.parse(input))
  .handler(async ({ data, context }) => {
    await requireShopSuperAdmin(context.userId);
    const product = {
      sku: data.sku,
      category: data.category,
      name: data.name,
      description: data.description,
      price_kes: data.priceKes,
      stock_on_hand: data.stockOnHand,
      active: data.active,
    };
    const result = data.id
      ? await supabaseAdmin
          .from("platform_shop_products")
          .update(product)
          .eq("id", data.id)
          .select("id")
          .single()
      : await supabaseAdmin.from("platform_shop_products").insert(product).select("id").single();
    if (result.error) {
      if (result.error.code === "23505") throw new Error("That SKU is already in use.");
      if (result.error.code === "23514") {
        throw new Error("Stock on hand cannot be less than stock already reserved for orders.");
      }
      throw result.error;
    }
    return { id: result.data.id };
  });

export const placeDeviceShopOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAal2])
  .validator((input: z.input<typeof PlaceOrderSchema>) => PlaceOrderSchema.parse(input))
  .handler(async ({ data, context }) => {
    const tenantId = await requireShopTenantAdmin(context.userId);
    const { error: expirationError } = await supabaseAdmin.rpc("expire_platform_shop_orders");
    if (expirationError) throw expirationError;
    const phone = normalizePhone(data.phone);
    if (!/^254[17]\d{8}$/.test(phone)) throw new Error("Enter a valid Kenyan M-Pesa number.");
    const { data: created, error } = await supabaseAdmin.rpc("place_platform_shop_order", {
      p_tenant_id: tenantId,
      p_contact_name: data.contactName,
      p_phone: phone,
      p_delivery_address: data.deliveryAddress,
      p_delivery_note: data.deliveryNote,
      p_items: data.items.map((item) => ({
        product_id: item.productId,
        quantity: item.quantity,
      })),
    });
    if (error) {
      if (error.code === "23514") throw new Error("Some selected items are no longer in stock.");
      throw error;
    }
    const order = created?.[0];
    if (!order) throw new Error("Could not create the equipment order.");
    try {
      await startShopOrderPayment(
        { id: order.order_id, order_number: order.order_number, phone, total_kes: order.total_kes },
        phone,
      );
    } catch (error) {
      const { error: cancelError } = await supabaseAdmin
        .from("platform_shop_orders")
        .update({ status: "cancelled", payment_status: "failed" })
        .eq("id", order.order_id)
        .eq("status", "pending_payment");
      if (cancelError)
        console.error("Could not release stock for failed shop checkout", cancelError);
      throw error;
    }
    return { orderNumber: order.order_number, message: "Check your phone for the M-Pesa prompt." };
  });

export const retryDeviceShopPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAal2])
  .validator((input: { orderId: string }) => z.object({ orderId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const tenantId = await requireShopTenantAdmin(context.userId);
    const { error: expirationError } = await supabaseAdmin.rpc("expire_platform_shop_orders");
    if (expirationError) throw expirationError;
    const { data: order, error } = await supabaseAdmin
      .from("platform_shop_orders")
      .select("id,order_number,phone,total_kes,status")
      .eq("id", data.orderId)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    if (error) throw error;
    if (!order || order.status !== "pending_payment") {
      throw new Error("This order is no longer awaiting payment.");
    }
    await startShopOrderPayment(order, order.phone);
    return { message: "Check your phone for the M-Pesa prompt." };
  });

const UpdateOrderSchema = z.object({
  orderId: z.string().uuid(),
  status: z.enum(["paid", "processing", "shipped", "delivered", "cancelled"]),
  trackingReference: z.string().trim().max(160).optional(),
  adminNote: z.string().trim().max(1000).optional(),
});

export const updatePlatformShopOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAal2])
  .validator((input: z.input<typeof UpdateOrderSchema>) => UpdateOrderSchema.parse(input))
  .handler(async ({ data, context }) => {
    await requireShopSuperAdmin(context.userId);
    const { data: order, error: orderError } = await supabaseAdmin
      .from("platform_shop_orders")
      .select("id,status")
      .eq("id", data.orderId)
      .maybeSingle();
    if (orderError) throw orderError;
    if (!order) throw new Error("This order could not be found.");

    const transitions: Record<string, string[]> = {
      pending_payment: ["cancelled"],
      payment_review: ["paid", "cancelled"],
      paid: ["processing", "cancelled"],
      processing: ["shipped", "cancelled"],
      shipped: ["delivered"],
    };
    if (!transitions[order.status]?.includes(data.status)) {
      throw new Error("That order status change is not allowed.");
    }

    const update: {
      status: string;
      payment_status?: string;
      payment_method?: string;
      payment_review_reason?: string | null;
      paid_at?: string;
      tracking_reference?: string | null;
      admin_note?: string;
    } = { status: data.status };
    if (data.status === "paid" && order.status === "payment_review") {
      update.payment_status = "completed";
      update.payment_method = "admin_confirmed";
      update.payment_review_reason = null;
      update.paid_at = new Date().toISOString();
    }
    if (data.status === "shipped") update.tracking_reference = data.trackingReference || null;
    if (data.adminNote !== undefined) update.admin_note = data.adminNote;
    const { data: updatedOrder, error: updateError } = await supabaseAdmin
      .from("platform_shop_orders")
      .update(update)
      .eq("id", data.orderId)
      .eq("status", order.status)
      .select("id")
      .maybeSingle();
    if (updateError) throw updateError;
    if (!updatedOrder)
      throw new Error("The order changed while you were updating it. Refresh and try again.");
    return { success: true };
  });
