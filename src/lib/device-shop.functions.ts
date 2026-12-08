import { randomBytes } from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  isSafeShopImageUrl,
  mapPublicShopProducts,
  type PublicShopProduct,
} from "@/lib/device-shop-catalog";
import { normalizePhone } from "@/lib/mpesa.server";
import { requireSupabaseAal2 } from "@/lib/require-aal2";
import { startPlatformDarajaStkPush } from "@/lib/daraja.server";
import { loadPlatformServiceSecrets } from "@/lib/platform-service-secrets.server";
import { sendPlatformShopQuoteEmail } from "@/lib/platform-shop-email.server";
import { clientIp, rateLimit } from "@/lib/rate-limit.server";
import type { Tables } from "@/integrations/supabase/types";

const ProductCategories = ["router", "ont", "access_point", "switch", "cable", "other"] as const;
const DeliveryMethods = ["courier", "express_rider", "pickup"] as const;

function nullableRpcString(value: string | null): string {
  // Generated RPC types do not represent nullable PostgreSQL arguments; the value stays unchanged at runtime.
  return value as string;
}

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
  imageUrl: z
    .string()
    .trim()
    .max(750_000)
    .refine(isSafeShopImageUrl, "Enter a valid HTTPS image URL or upload an image.")
    .nullable()
    .optional(),
  priceKes: z.number().int().min(1).max(1_000_000),
  stockOnHand: z.number().int().min(0).max(100_000),
  active: z.boolean(),
});

const ShippingFieldsSchema = z.object({
  contactName: z.string().trim().min(1).max(120),
  deliveryMethod: z.enum(DeliveryMethods).default("courier"),
  shippingCounty: z.string().trim().max(80).default(""),
  shippingTown: z.string().trim().max(80).default(""),
  deliveryAddress: z.string().trim().min(5).max(500),
  deliveryNote: z.string().trim().max(1000).default(""),
  alternatePhone: z.string().trim().max(30).optional().default(""),
  recipientEmail: z
    .union([z.literal(""), z.string().trim().email().max(254)])
    .optional()
    .default(""),
});

const PlaceOrderSchema = ShippingFieldsSchema.extend({
  phone: z.string().trim().min(7).max(30),
  items: z
    .array(z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1).max(20) }))
    .min(1)
    .max(50),
});

const UpdateOrderShippingSchema = ShippingFieldsSchema.extend({
  orderId: z.string().uuid(),
});

const TrackOrderSchema = z.object({
  orderNumber: z.string().trim().min(4).max(40),
  phone: z.string().trim().min(7).max(30),
});

const PublicPlaceOrderSchema = PlaceOrderSchema.extend({
  contactEmail: z.string().trim().email().max(254),
});

const RfqItemSchema = z.object({
  description: z.string().trim().min(2).max(500),
  quantity: z.number().int().min(1).max(100_000),
  productId: z.string().uuid().optional(),
});

const RfqUploadSchema = z.object({
  fileName: z.string().trim().min(1).max(180),
  contentType: z.enum([
    "application/pdf",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ]),
  base64Data: z.string().min(16).max(4_200_000),
});

const SubmitRfqSchema = z
  .object({
    contactName: z.string().trim().min(1).max(120),
    companyName: z.string().trim().max(160).default(""),
    email: z.string().trim().email().max(254),
    phone: z.string().trim().min(7).max(30),
    shippingCounty: z.string().trim().max(80).default(""),
    shippingTown: z.string().trim().max(80).default(""),
    deliveryAddress: z.string().trim().max(500).default(""),
    deliveryNote: z.string().trim().max(1000).default(""),
    projectSummary: z.string().trim().min(20).max(3000),
    requestedItems: z.array(RfqItemSchema).max(50).default([]),
    boqUpload: RfqUploadSchema.nullable().default(null),
  })
  .refine((value) => value.requestedItems.length > 0 || value.boqUpload !== null, {
    message: "Add requested items or attach a bill of quantities.",
  });

const RfqLookupSchema = z.object({
  rfqNumber: z.string().trim().min(4).max(40),
  phone: z.string().trim().min(7).max(30),
});

const SaveRfqQuoteSchema = z.object({
  rfqId: z.string().uuid(),
  status: z.enum([
    "submitted",
    "under_review",
    "supplier_sourcing",
    "quotation_prepared",
    "sent_to_customer",
    "rejected",
  ]),
  adminNote: z.string().trim().max(2000).default(""),
  quoteTerms: z.string().trim().max(3000).default(""),
  quoteValidUntil: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  quoteShippingKes: z.number().int().min(0).max(2_000_000_000),
  quoteItems: z
    .array(
      z.object({
        productId: z.string().uuid().nullable().default(null),
        sku: z.string().trim().max(48).default(""),
        description: z.string().trim().min(1).max(500),
        quantity: z.number().int().min(1).max(100_000),
        unitPriceKes: z.number().int().min(1).max(1_000_000),
        taxKes: z.number().int().min(0).max(2_000_000_000).default(0),
      }),
    )
    .max(100),
});

const UploadProductImageSchema = z.object({
  contentType: z.enum(["image/png", "image/jpeg", "image/webp", "image/gif"]),
  base64Data: z.string().min(16).max(4_500_000),
});

const RFQ_FILE_MIME_BY_EXTENSION: Record<string, z.infer<typeof RfqUploadSchema>["contentType"]> = {
  pdf: "application/pdf",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

function decodeRfqAttachment(upload: z.infer<typeof RfqUploadSchema>): {
  bytes: Buffer;
  extension: string;
} {
  const extension = upload.fileName.toLowerCase().split(".").pop() ?? "";
  if (RFQ_FILE_MIME_BY_EXTENSION[extension] !== upload.contentType) {
    throw new Error("Choose a matching PDF, Excel, or Word file.");
  }
  const bytes = Buffer.from(upload.base64Data, "base64");
  if (
    !bytes.length ||
    bytes.length > 3 * 1024 * 1024 ||
    bytes.toString("base64") !== upload.base64Data
  ) {
    throw new Error("The BOQ file must be a valid file smaller than 3 MB.");
  }
  const validSignature =
    extension === "pdf"
      ? bytes.subarray(0, 5).toString("ascii") === "%PDF-"
      : extension === "xls" || extension === "doc"
        ? bytes.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))
        : bytes.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
  if (!validSignature) throw new Error("The BOQ file content does not match its file type.");
  return { bytes, extension };
}

function parseOptionalKenyanPhone(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  const normalized = normalizePhone(trimmed);
  if (!/^254[17]\d{8}$/.test(normalized)) {
    throw new Error("Alternate phone must be a valid Kenyan mobile number.");
  }
  return normalized;
}

async function loadOrderRelations(orderIds: string[]) {
  if (!orderIds.length) {
    return {
      itemsByOrder: new Map<string, Tables<"platform_shop_order_items">[]>(),
      eventsByOrder: new Map<string, Tables<"platform_shop_order_events">[]>(),
    };
  }
  const [itemsResult, eventsResult] = await Promise.all([
    supabaseAdmin.from("platform_shop_order_items").select("*").in("order_id", orderIds),
    supabaseAdmin
      .from("platform_shop_order_events")
      .select("*")
      .in("order_id", orderIds)
      .order("created_at", { ascending: true }),
  ]);
  if (itemsResult.error) throw itemsResult.error;
  if (eventsResult.error) throw eventsResult.error;

  const itemsByOrder = new Map<string, Tables<"platform_shop_order_items">[]>();
  for (const item of itemsResult.data ?? []) {
    const current = itemsByOrder.get(item.order_id) ?? [];
    current.push(item);
    itemsByOrder.set(item.order_id, current);
  }
  const eventsByOrder = new Map<string, Tables<"platform_shop_order_events">[]>();
  for (const event of eventsResult.data ?? []) {
    const current = eventsByOrder.get(event.order_id) ?? [];
    current.push(event);
    eventsByOrder.set(event.order_id, current);
  }
  return { itemsByOrder, eventsByOrder };
}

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

async function createShopOrderAndStartPayment(
  data: z.infer<typeof PlaceOrderSchema>,
  tenantId: string | null,
  keepOrderIfPaymentFails = false,
): Promise<{ orderNumber: string; paymentPromptStarted: boolean }> {
  const { error: expirationError } = await supabaseAdmin.rpc("expire_platform_shop_orders");
  if (expirationError) throw expirationError;
  const phone = normalizePhone(data.phone);
  if (!/^254[17]\d{8}$/.test(phone)) throw new Error("Enter a valid Kenyan M-Pesa number.");
  const alternatePhone = parseOptionalKenyanPhone(data.alternatePhone);
  const { data: created, error } = await supabaseAdmin.rpc("place_platform_shop_order", {
    p_tenant_id: nullableRpcString(tenantId),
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

  const { error: shippingError } = await supabaseAdmin
    .from("platform_shop_orders")
    .update({
      delivery_method: data.deliveryMethod,
      shipping_county: data.shippingCounty,
      shipping_town: data.shippingTown,
      recipient_email: data.recipientEmail?.trim() || null,
      alternate_phone: alternatePhone,
    })
    .eq("id", order.order_id);
  if (shippingError) {
    console.error("Could not persist extended shipping fields on order", shippingError);
    const { error: cancelError } = await supabaseAdmin
      .from("platform_shop_orders")
      .update({ status: "cancelled", payment_status: "failed" })
      .eq("id", order.order_id)
      .eq("status", "pending_payment");
    if (cancelError) {
      console.error("Could not release stock after shipping details failed to save", cancelError);
    }
    throw shippingError;
  }

  let paymentPromptStarted = false;
  try {
    await startShopOrderPayment(
      { id: order.order_id, order_number: order.order_number, phone, total_kes: order.total_kes },
      phone,
    );
    paymentPromptStarted = true;
  } catch (error) {
    if (keepOrderIfPaymentFails) {
      console.error("Could not start M-Pesa for public shop order", error);
    } else {
      const { error: cancelError } = await supabaseAdmin
        .from("platform_shop_orders")
        .update({ status: "cancelled", payment_status: "failed" })
        .eq("id", order.order_id)
        .eq("status", "pending_payment");
      if (cancelError)
        console.error("Could not release stock for failed shop checkout", cancelError);
      throw error;
    }
  }
  return { orderNumber: order.order_number, paymentPromptStarted };
}

/** Returns active shop products with available stock counts for the public landing storefront. */
export const getPublicDeviceShopCatalog = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ products: PublicShopProduct[] }> => {
    const { data, error } = await supabaseAdmin
      .from("platform_shop_products")
      .select("id,sku,category,name,description,image_url,price_kes,stock_on_hand,stock_reserved")
      .eq("active", true)
      .order("name");
    if (error) throw error;
    return { products: mapPublicShopProducts(data ?? []) };
  },
);

export const placePublicDeviceShopOrder = createServerFn({ method: "POST" })
  .validator((input: z.input<typeof PublicPlaceOrderSchema>) => PublicPlaceOrderSchema.parse(input))
  .handler(async ({ data }) => {
    const ip = clientIp(getRequest());
    if (!rateLimit(`public-device-shop-checkout:${ip}`, 8, 15 * 60_000)) {
      throw new Error("Too many checkout attempts. Please wait and try again.");
    }
    const { contactEmail, ...checkout } = data;
    const order = await createShopOrderAndStartPayment(
      { ...checkout, recipientEmail: contactEmail },
      null,
      true,
    );
    return {
      ...order,
      message: order.paymentPromptStarted
        ? "Order created. Check your phone for the M-Pesa prompt."
        : "Order saved, but the M-Pesa prompt could not start. Track the order and retry payment.",
    };
  });

export const retryPublicDeviceShopPayment = createServerFn({ method: "POST" })
  .validator((input: z.input<typeof TrackOrderSchema>) => TrackOrderSchema.parse(input))
  .handler(async ({ data }) => {
    const ip = clientIp(getRequest());
    if (!rateLimit(`public-device-shop-payment-retry:${ip}`, 6, 15 * 60_000)) {
      throw new Error("Too many payment attempts. Please wait and try again.");
    }
    const { error: expirationError } = await supabaseAdmin.rpc("expire_platform_shop_orders");
    if (expirationError) throw expirationError;
    const phone = normalizePhone(data.phone);
    if (!/^254[17]\d{8}$/.test(phone)) throw new Error("Enter a valid Kenyan M-Pesa number.");
    const { data: order, error } = await supabaseAdmin
      .from("platform_shop_orders")
      .select("id,order_number,phone,alternate_phone,total_kes,status,payment_status")
      .eq("order_number", data.orderNumber.trim().toUpperCase())
      .maybeSingle();
    if (error) throw error;
    if (
      !order ||
      (order.phone !== phone && order.alternate_phone !== phone) ||
      order.status !== "pending_payment" ||
      order.payment_status === "completed"
    ) {
      throw new Error("No unpaid order matched that order number and phone number.");
    }
    await startShopOrderPayment(order, phone);
    return { message: "Check your phone for the M-Pesa prompt." };
  });

export const submitPublicDeviceShopRfq = createServerFn({ method: "POST" })
  .validator((input: z.input<typeof SubmitRfqSchema>) => SubmitRfqSchema.parse(input))
  .handler(async ({ data }) => {
    const ip = clientIp(getRequest());
    if (!rateLimit(`public-device-shop-rfq:${ip}`, 5, 15 * 60_000)) {
      throw new Error("Too many quotation requests. Please wait and try again.");
    }
    const phone = normalizePhone(data.phone);
    if (!/^254[17]\d{8}$/.test(phone)) throw new Error("Enter a valid Kenyan mobile number.");

    let boqPath: string | null = null;
    if (data.boqUpload) {
      const { bytes, extension } = decodeRfqAttachment(data.boqUpload);
      boqPath = `rfqs/${Date.now()}-${randomBytes(12).toString("hex")}.${extension}`;
      const { error: uploadError } = await supabaseAdmin.storage
        .from("shop-rfq-files")
        .upload(boqPath, bytes, {
          contentType: data.boqUpload.contentType,
          upsert: false,
        });
      if (uploadError) throw uploadError;
    }

    const { data: submitted, error } = await supabaseAdmin.rpc("submit_platform_shop_rfq", {
      p_contact_name: data.contactName,
      p_company_name: data.companyName,
      p_email: data.email.toLowerCase(),
      p_phone: phone,
      p_shipping_county: data.shippingCounty,
      p_shipping_town: data.shippingTown,
      p_delivery_address: data.deliveryAddress,
      p_delivery_note: data.deliveryNote,
      p_project_summary: data.projectSummary,
      p_boq_storage_path: nullableRpcString(boqPath),
      p_requested_items: data.requestedItems.map((item) => ({
        description: item.description,
        quantity: item.quantity,
        product_id: item.productId ?? null,
      })),
    });
    if (error) {
      if (boqPath) {
        const { error: cleanupError } = await supabaseAdmin.storage
          .from("shop-rfq-files")
          .remove([boqPath]);
        if (cleanupError) {
          console.error("Could not remove BOQ uploaded for a rejected RFQ", cleanupError);
        }
      }
      throw error;
    }
    const rfq = submitted?.[0];
    if (!rfq) throw new Error("Could not create the quotation request.");
    return { rfqNumber: rfq.rfq_number };
  });

export const getPublicDeviceShopRfq = createServerFn({ method: "POST" })
  .validator((input: z.input<typeof RfqLookupSchema>) => RfqLookupSchema.parse(input))
  .handler(async ({ data }) => {
    const ip = clientIp(getRequest());
    if (!rateLimit(`public-device-shop-rfq-lookup:${ip}`, 20, 60_000)) {
      throw new Error("Too many quotation lookups. Please wait a minute and try again.");
    }
    const phone = normalizePhone(data.phone);
    if (!/^254[17]\d{8}$/.test(phone))
      throw new Error("Enter the Kenyan phone number used on the request.");
    const { data: rfq, error } = await supabaseAdmin
      .from("platform_shop_rfqs")
      .select(
        "id,rfq_number,status,project_summary,quote_valid_until,quote_shipping_kes,quote_tax_kes,quote_total_kes,quote_terms,accepted_order_id",
      )
      .eq("rfq_number", data.rfqNumber.trim().toUpperCase())
      .eq("phone", phone)
      .maybeSingle();
    if (error) throw error;
    if (!rfq) throw new Error("No quotation matched that reference and phone number.");

    const [requestedResult, quoteResult, orderResult] = await Promise.all([
      supabaseAdmin
        .from("platform_shop_rfq_items")
        .select("id,requested_description,quantity")
        .eq("rfq_id", rfq.id)
        .order("created_at"),
      ["sent_to_customer", "accepted", "order_created", "fulfilled"].includes(rfq.status)
        ? supabaseAdmin
            .from("platform_shop_rfq_quote_items")
            .select("id,sku,description,quantity,unit_price_kes,tax_kes,line_total_kes")
            .eq("rfq_id", rfq.id)
            .order("created_at")
        : Promise.resolve({ data: [], error: null }),
      rfq.accepted_order_id
        ? supabaseAdmin
            .from("platform_shop_orders")
            .select("order_number,status")
            .eq("id", rfq.accepted_order_id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);
    if (requestedResult.error) throw requestedResult.error;
    if (quoteResult.error) throw quoteResult.error;
    if (orderResult.error) throw orderResult.error;
    return {
      rfqNumber: rfq.rfq_number,
      status: rfq.status,
      projectSummary: rfq.project_summary,
      requestedItems: requestedResult.data ?? [],
      quoteItems: quoteResult.data ?? [],
      quoteValidUntil: rfq.quote_valid_until,
      quoteShippingKes: rfq.quote_shipping_kes,
      quoteTaxKes: rfq.quote_tax_kes,
      quoteTotalKes: rfq.quote_total_kes,
      quoteTerms: rfq.quote_terms,
      order: orderResult.data,
    };
  });

export const respondPublicDeviceShopRfq = createServerFn({ method: "POST" })
  .validator((input: z.input<typeof RfqLookupSchema> & { accept: boolean }) =>
    z.object({ ...RfqLookupSchema.shape, accept: z.boolean() }).parse(input),
  )
  .handler(async ({ data }) => {
    const ip = clientIp(getRequest());
    if (!rateLimit(`public-device-shop-rfq-response:${ip}`, 10, 15 * 60_000)) {
      throw new Error("Too many quotation responses. Please wait and try again.");
    }
    const phone = normalizePhone(data.phone);
    if (!/^254[17]\d{8}$/.test(phone))
      throw new Error("Enter the Kenyan phone number used on the request.");
    const { data: result, error } = await supabaseAdmin.rpc("respond_platform_shop_rfq", {
      p_rfq_number: data.rfqNumber.trim().toUpperCase(),
      p_phone: phone,
      p_accept: data.accept,
    });
    if (error) throw error;
    const response = result?.[0];
    if (!response) throw new Error("Could not update the quotation response.");
    let paymentPromptStarted = false;
    if (response.order_status === "pending_payment" && response.order_id && response.order_number) {
      try {
        await startShopOrderPayment(
          {
            id: response.order_id,
            order_number: response.order_number,
            phone,
            total_kes: response.total_kes,
          },
          phone,
        );
        paymentPromptStarted = true;
      } catch (paymentError) {
        console.error("Could not start M-Pesa for an accepted RFQ order", paymentError);
      }
    }
    return {
      orderNumber: response.order_number,
      orderStatus: response.order_status,
      paymentPromptStarted,
    };
  });

/** Public order tracker verified by both order number and buyer phone number. */
export const trackPublicDeviceShopOrder = createServerFn({ method: "POST" })
  .validator((input: z.input<typeof TrackOrderSchema>) => TrackOrderSchema.parse(input))
  .handler(async ({ data }) => {
    if (!rateLimit(`device-shop-tracking:${clientIp(getRequest())}`, 20, 60_000)) {
      throw new Error("Too many tracking attempts. Please wait a minute and try again.");
    }
    const { error: expirationError } = await supabaseAdmin.rpc("expire_platform_shop_orders");
    if (expirationError) throw expirationError;
    const normalizedPhone = normalizePhone(data.phone);
    if (!/^254[17]\d{8}$/.test(normalizedPhone)) {
      throw new Error("Enter the Kenyan M-Pesa phone number used on the order.");
    }
    const orderNumber = data.orderNumber.trim().toUpperCase();
    const { data: order, error } = await supabaseAdmin
      .from("platform_shop_orders")
      .select(
        "id,order_number,status,payment_status,delivery_method,shipping_county,shipping_town,delivery_address,courier_name,tracking_reference,estimated_delivery_at,phone,alternate_phone,total_kes,created_at,paid_at,processing_at,shipped_at,delivered_at,cancelled_at",
      )
      .eq("order_number", orderNumber)
      .maybeSingle();
    if (error) throw error;
    if (!order || (order.phone !== normalizedPhone && order.alternate_phone !== normalizedPhone)) {
      throw new Error("No order matched that order number and phone number.");
    }

    const { itemsByOrder, eventsByOrder } = await loadOrderRelations([order.id]);
    return {
      order_number: order.order_number,
      status: order.status,
      payment_status: order.payment_status,
      delivery_method: order.delivery_method,
      shipping_county: order.shipping_county,
      shipping_town: order.shipping_town,
      delivery_address: order.delivery_address,
      courier_name: order.courier_name,
      tracking_reference: order.tracking_reference,
      estimated_delivery_at: order.estimated_delivery_at,
      total_kes: order.total_kes,
      created_at: order.created_at,
      paid_at: order.paid_at,
      processing_at: order.processing_at,
      shipped_at: order.shipped_at,
      delivered_at: order.delivered_at,
      cancelled_at: order.cancelled_at,
      items: (itemsByOrder.get(order.id) ?? []).map((item) => ({
        id: item.id,
        product_name: item.product_name,
        sku: item.sku,
        quantity: item.quantity,
        line_total_kes: item.line_total_kes,
      })),
      events: (eventsByOrder.get(order.id) ?? []).map((event) => ({
        id: event.id,
        status: event.status,
        title: event.title,
        detail: event.detail,
        created_at: event.created_at,
      })),
    };
  });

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
    const { itemsByOrder, eventsByOrder } = await loadOrderRelations(
      orders.map((order) => order.id),
    );
    return {
      products: (productsResult.data ?? []).map((product) => ({
        ...product,
        available_stock: product.stock_on_hand - product.stock_reserved,
      })),
      orders: orders.map((order) => ({
        ...order,
        items: itemsByOrder.get(order.id) ?? [],
        events: eventsByOrder.get(order.id) ?? [],
      })),
    };
  });

export const getSuperAdminDeviceShop = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAal2])
  .handler(async ({ context }) => {
    await requireShopSuperAdmin(context.userId);
    const { error: expirationError } = await supabaseAdmin.rpc("expire_platform_shop_orders");
    if (expirationError) throw expirationError;
    const [productsResult, ordersResult, tenantsResult, rfqsResult] = await Promise.all([
      supabaseAdmin.from("platform_shop_products").select("*").order("name"),
      supabaseAdmin
        .from("platform_shop_orders")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200),
      supabaseAdmin.from("tenants").select("id,name,slug"),
      supabaseAdmin
        .from("platform_shop_rfqs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200),
    ]);
    if (productsResult.error) throw productsResult.error;
    if (ordersResult.error) throw ordersResult.error;
    if (tenantsResult.error) throw tenantsResult.error;
    if (rfqsResult.error) throw rfqsResult.error;
    const orders = ordersResult.data ?? [];
    const rfqs = rfqsResult.data ?? [];
    const { itemsByOrder, eventsByOrder } = await loadOrderRelations(
      orders.map((order) => order.id),
    );
    const rfqIds = rfqs.map((rfq) => rfq.id);
    const [requestedItemsResult, quoteItemsResult, rfqEventsResult] = rfqIds.length
      ? await Promise.all([
          supabaseAdmin.from("platform_shop_rfq_items").select("*").in("rfq_id", rfqIds),
          supabaseAdmin
            .from("platform_shop_rfq_quote_items")
            .select("*")
            .in("rfq_id", rfqIds)
            .order("created_at"),
          supabaseAdmin
            .from("platform_shop_rfq_events")
            .select("*")
            .in("rfq_id", rfqIds)
            .order("created_at"),
        ])
      : [
          { data: [], error: null },
          { data: [], error: null },
          { data: [], error: null },
        ];
    if (requestedItemsResult.error) throw requestedItemsResult.error;
    if (quoteItemsResult.error) throw quoteItemsResult.error;
    if (rfqEventsResult.error) throw rfqEventsResult.error;
    const requestedItemsByRfq = new Map<string, Tables<"platform_shop_rfq_items">[]>();
    for (const item of requestedItemsResult.data ?? []) {
      requestedItemsByRfq.set(item.rfq_id, [...(requestedItemsByRfq.get(item.rfq_id) ?? []), item]);
    }
    const quoteItemsByRfq = new Map<string, Tables<"platform_shop_rfq_quote_items">[]>();
    for (const item of quoteItemsResult.data ?? []) {
      quoteItemsByRfq.set(item.rfq_id, [...(quoteItemsByRfq.get(item.rfq_id) ?? []), item]);
    }
    const rfqEventsByRfq = new Map<string, Tables<"platform_shop_rfq_events">[]>();
    for (const event of rfqEventsResult.data ?? []) {
      rfqEventsByRfq.set(event.rfq_id, [...(rfqEventsByRfq.get(event.rfq_id) ?? []), event]);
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
        tenant_name: order.tenant_id
          ? (tenantNames.get(order.tenant_id) ?? "ISP tenant")
          : "Public customer",
        items: itemsByOrder.get(order.id) ?? [],
        events: eventsByOrder.get(order.id) ?? [],
      })),
      rfqs: rfqs.map((rfq) => ({
        ...rfq,
        requested_items: requestedItemsByRfq.get(rfq.id) ?? [],
        quote_items: quoteItemsByRfq.get(rfq.id) ?? [],
        events: rfqEventsByRfq.get(rfq.id) ?? [],
      })),
    };
  });

export const saveSuperAdminDeviceShopRfq = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAal2])
  .validator((input: z.input<typeof SaveRfqQuoteSchema>) => SaveRfqQuoteSchema.parse(input))
  .handler(async ({ data, context }) => {
    await requireShopSuperAdmin(context.userId);
    const { data: totalKes, error } = await supabaseAdmin.rpc("save_platform_shop_rfq_quote", {
      p_rfq_id: data.rfqId,
      p_status: data.status,
      p_admin_note: data.adminNote,
      p_quote_terms: data.quoteTerms,
      p_quote_valid_until: nullableRpcString(data.quoteValidUntil),
      p_quote_shipping_kes: data.quoteShippingKes,
      p_quote_items: data.quoteItems.map((item) => ({
        product_id: item.productId,
        sku: item.sku,
        description: item.description,
        quantity: item.quantity,
        unit_price_kes: item.unitPriceKes,
        tax_kes: item.taxKes,
      })),
      p_actor_id: context.userId,
    });
    if (error) throw error;
    let emailSent: boolean | null = null;
    if (data.status === "sent_to_customer") {
      try {
        const { data: rfq, error: rfqError } = await supabaseAdmin
          .from("platform_shop_rfqs")
          .select("contact_name,email,rfq_number,quote_total_kes,quote_valid_until,quote_terms")
          .eq("id", data.rfqId)
          .single();
        if (rfqError) throw rfqError;
        const secrets = await loadPlatformServiceSecrets();
        const appBaseUrl = secrets.APP_BASE_URL?.trim();
        if (!appBaseUrl) throw new Error("The platform application URL is not configured.");
        const baseUrl = new URL(appBaseUrl);
        if (baseUrl.protocol !== "https:" || baseUrl.username || baseUrl.password) {
          throw new Error("The platform application URL must use HTTPS.");
        }
        await sendPlatformShopQuoteEmail({
          recipient: rfq.email,
          contactName: rfq.contact_name,
          rfqNumber: rfq.rfq_number,
          totalKes: rfq.quote_total_kes,
          quoteValidUntil: rfq.quote_valid_until ?? "",
          quoteTerms: rfq.quote_terms,
          marketplaceUrl: new URL("/marketplace", baseUrl).toString(),
        });
        emailSent = true;
      } catch (emailError) {
        console.error("Could not email the customer their device shop quotation", emailError);
        emailSent = false;
      }
    }
    return { totalKes, emailSent };
  });

export const getSuperAdminDeviceShopRfqFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAal2])
  .validator((input: { rfqId: string }) => z.object({ rfqId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireShopSuperAdmin(context.userId);
    const { data: rfq, error } = await supabaseAdmin
      .from("platform_shop_rfqs")
      .select("boq_storage_path")
      .eq("id", data.rfqId)
      .maybeSingle();
    if (error) throw error;
    if (!rfq?.boq_storage_path) throw new Error("This request has no attached BOQ file.");
    const { data: signed, error: signedError } = await supabaseAdmin.storage
      .from("shop-rfq-files")
      .createSignedUrl(rfq.boq_storage_path, 60);
    if (signedError) throw signedError;
    return { url: signed.signedUrl };
  });

export const confirmSuperAdminDeviceShopOrderAvailability = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAal2])
  .validator((input: { orderId: string }) => z.object({ orderId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireShopSuperAdmin(context.userId);
    const { data: confirmed, error } = await supabaseAdmin.rpc(
      "confirm_platform_shop_order_availability",
      { p_order_id: data.orderId, p_actor_id: context.userId },
    );
    if (error) throw error;
    const order = confirmed?.[0];
    if (!order) throw new Error("Could not confirm supplier availability.");
    try {
      await startShopOrderPayment(
        {
          id: data.orderId,
          order_number: order.order_number,
          phone: order.phone,
          total_kes: order.total_kes,
        },
        order.phone,
      );
    } catch (error) {
      console.error("Availability confirmed but M-Pesa could not be started", error);
      throw new Error(
        "Availability was confirmed, but the M-Pesa prompt could not start. Retry payment from the order desk.",
      );
    }
    return { orderNumber: order.order_number };
  });

export const retrySuperAdminDeviceShopPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAal2])
  .validator((input: { orderId: string }) => z.object({ orderId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireShopSuperAdmin(context.userId);
    const { data: order, error } = await supabaseAdmin
      .from("platform_shop_orders")
      .select("id,order_number,phone,total_kes,status,payment_status")
      .eq("id", data.orderId)
      .maybeSingle();
    if (error) throw error;
    if (!order || order.status !== "pending_payment" || order.payment_status === "completed") {
      throw new Error("This order is no longer awaiting payment.");
    }
    await startShopOrderPayment(order, order.phone);
    return { message: "M-Pesa prompt sent." };
  });

/** Uploads a product image into the platform shop-assets Storage bucket and returns its public route. */
export const uploadPlatformShopProductImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAal2])
  .validator((input: z.input<typeof UploadProductImageSchema>) =>
    UploadProductImageSchema.parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireShopSuperAdmin(context.userId);
    const bytes = Buffer.from(data.base64Data, "base64");
    if (!bytes.length || bytes.length > 3 * 1024 * 1024) {
      throw new Error("Product image must be under 3 MB.");
    }
    if (bytes.toString("base64") !== data.base64Data) {
      throw new Error("Product image data is invalid.");
    }
    const signatureMatches = {
      "image/png": bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
      "image/jpeg": bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255])),
      "image/webp":
        bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
        bytes.subarray(8, 12).toString("ascii") === "WEBP",
      "image/gif": ["GIF87a", "GIF89a"].includes(bytes.subarray(0, 6).toString("ascii")),
    };
    if (!signatureMatches[data.contentType]) {
      throw new Error("The selected file does not match its image format.");
    }
    const extByType: Record<typeof data.contentType, string> = {
      "image/png": "png",
      "image/jpeg": "jpg",
      "image/webp": "webp",
      "image/gif": "gif",
    };
    const path = `products/${Date.now()}-${randomBytes(6).toString("hex")}.${extByType[data.contentType]}`;
    const { error } = await supabaseAdmin.storage
      .from("shop-assets")
      .upload(path, bytes, { contentType: data.contentType, upsert: false });
    if (error) throw error;
    return { imageUrl: `/api/public/shop-image?path=${encodeURIComponent(path)}` };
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
      image_url: data.imageUrl?.trim() ? data.imageUrl.trim() : null,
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
    const order = await createShopOrderAndStartPayment(data, tenantId);
    return { ...order, message: "Check your phone for the M-Pesa prompt." };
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

export const updateTenantShopOrderShipping = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAal2])
  .validator((input: z.input<typeof UpdateOrderShippingSchema>) =>
    UpdateOrderShippingSchema.parse(input),
  )
  .handler(async ({ data, context }) => {
    const tenantId = await requireShopTenantAdmin(context.userId);
    const alternatePhone = parseOptionalKenyanPhone(data.alternatePhone);
    const { data: order, error: orderError } = await supabaseAdmin
      .from("platform_shop_orders")
      .select("id,status")
      .eq("id", data.orderId)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    if (orderError) throw orderError;
    if (!order) throw new Error("Order not found.");
    if (!["pending_payment", "payment_review", "paid"].includes(order.status)) {
      throw new Error("Shipping details can only be changed before the order enters preparation.");
    }

    const { error: updateError } = await supabaseAdmin
      .from("platform_shop_orders")
      .update({
        contact_name: data.contactName,
        delivery_method: data.deliveryMethod,
        shipping_county: data.shippingCounty,
        shipping_town: data.shippingTown,
        delivery_address: data.deliveryAddress,
        delivery_note: data.deliveryNote,
        alternate_phone: alternatePhone,
        recipient_email: data.recipientEmail?.trim() ? data.recipientEmail.trim() : null,
      })
      .eq("id", order.id)
      .eq("tenant_id", tenantId);
    if (updateError) throw updateError;

    const { error: eventError } = await supabaseAdmin.from("platform_shop_order_events").insert({
      order_id: order.id,
      status: "update",
      title: "Shipping details updated",
      detail: [data.shippingTown, data.shippingCounty, data.deliveryAddress]
        .filter(Boolean)
        .join(", ")
        .slice(0, 500),
      created_by: context.userId,
    });
    if (eventError) throw eventError;
    return { success: true };
  });

export const cancelTenantShopOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAal2])
  .validator((input: { orderId: string }) => z.object({ orderId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const tenantId = await requireShopTenantAdmin(context.userId);
    const { data: updated, error } = await supabaseAdmin
      .from("platform_shop_orders")
      .update({ status: "cancelled", payment_status: "failed" })
      .eq("id", data.orderId)
      .eq("tenant_id", tenantId)
      .eq("status", "pending_payment")
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!updated) throw new Error("Only orders awaiting payment can be cancelled here.");
    return { success: true };
  });

export const confirmTenantShopOrderDelivery = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAal2])
  .validator((input: { orderId: string }) => z.object({ orderId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const tenantId = await requireShopTenantAdmin(context.userId);
    const { data: updated, error } = await supabaseAdmin
      .from("platform_shop_orders")
      .update({ status: "delivered" })
      .eq("id", data.orderId)
      .eq("tenant_id", tenantId)
      .eq("status", "shipped")
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!updated) throw new Error("Only shipped orders can be confirmed as delivered.");
    return { success: true };
  });

const UpdateOrderSchema = z.object({
  orderId: z.string().uuid(),
  status: z.enum(["paid", "processing", "shipped", "delivered", "cancelled"]),
  courierName: z.string().trim().max(100).optional(),
  trackingReference: z.string().trim().max(160).optional(),
  estimatedDeliveryAt: z.string().trim().max(40).optional(),
  adminNote: z.string().trim().max(1000).optional(),
});

const AddOrderEventSchema = z.object({
  orderId: z.string().uuid(),
  title: z.string().trim().min(2).max(140),
  detail: z.string().trim().max(500).default(""),
  courierName: z.string().trim().max(100).optional(),
  trackingReference: z.string().trim().max(160).optional(),
  estimatedDeliveryAt: z.string().trim().max(40).optional(),
});

function parseOptionalIsoDate(raw: string | undefined): string | null | undefined {
  if (raw === undefined) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) throw new Error("Enter a valid estimated delivery date.");
  return parsed.toISOString();
}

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
      awaiting_supplier: ["cancelled"],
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
      courier_name?: string | null;
      tracking_reference?: string | null;
      estimated_delivery_at?: string | null;
      admin_note?: string;
    } = { status: data.status };
    if (data.status === "paid" && order.status === "payment_review") {
      update.payment_status = "completed";
      update.payment_method = "admin_confirmed";
      update.payment_review_reason = null;
      update.paid_at = new Date().toISOString();
    }
    if (data.courierName !== undefined) update.courier_name = data.courierName || null;
    if (data.trackingReference !== undefined) {
      update.tracking_reference = data.trackingReference || null;
    }
    const eta = parseOptionalIsoDate(data.estimatedDeliveryAt);
    if (eta !== undefined) update.estimated_delivery_at = eta;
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

export const addPlatformShopOrderEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAal2])
  .validator((input: z.input<typeof AddOrderEventSchema>) => AddOrderEventSchema.parse(input))
  .handler(async ({ data, context }) => {
    await requireShopSuperAdmin(context.userId);
    const { data: order, error: orderError } = await supabaseAdmin
      .from("platform_shop_orders")
      .select("id,status")
      .eq("id", data.orderId)
      .maybeSingle();
    if (orderError) throw orderError;
    if (!order) throw new Error("Order not found.");

    const patch: {
      courier_name?: string | null;
      tracking_reference?: string | null;
      estimated_delivery_at?: string | null;
    } = {};
    if (data.courierName !== undefined) patch.courier_name = data.courierName || null;
    if (data.trackingReference !== undefined) {
      patch.tracking_reference = data.trackingReference || null;
    }
    const eta = parseOptionalIsoDate(data.estimatedDeliveryAt);
    if (eta !== undefined) patch.estimated_delivery_at = eta;
    if (Object.keys(patch).length > 0) {
      const { error: patchError } = await supabaseAdmin
        .from("platform_shop_orders")
        .update(patch)
        .eq("id", order.id);
      if (patchError) throw patchError;
    }

    const { error: eventError } = await supabaseAdmin.from("platform_shop_order_events").insert({
      order_id: order.id,
      status: "update",
      title: data.title,
      detail: data.detail,
      created_by: context.userId,
    });
    if (eventError) throw eventError;
    return { success: true };
  });
