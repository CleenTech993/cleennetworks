import { createFileRoute } from "@tanstack/react-router";
import type { Json } from "@/integrations/supabase/types";

type C2bCallback = {
  TransID?: string;
  TransTime?: string;
  TransAmount?: string | number;
  BusinessShortCode?: string | number;
  ShortCode?: string | number;
  BillRefNumber?: string;
  MSISDN?: string | number;
  FirstName?: string;
  MiddleName?: string;
  LastName?: string;
};

function transactionDate(value: string): string | null {
  if (!/^\d{14}$/.test(value)) return null;
  const [year, month, day, hour, minute, second] = [
    value.slice(0, 4),
    value.slice(4, 6),
    value.slice(6, 8),
    value.slice(8, 10),
    value.slice(10, 12),
    value.slice(12, 14),
  ].map(Number);
  const localTime = Date.UTC(year, month - 1, day, hour, minute, second);
  const check = new Date(localTime);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day ||
    check.getUTCHours() !== hour ||
    check.getUTCMinutes() !== minute ||
    check.getUTCSeconds() !== second
  ) {
    return null;
  }
  return new Date(localTime - 3 * 60 * 60 * 1000).toISOString();
}

export const Route = createFileRoute("/api/public/mpesa/c2b/$tenantId/$shortcode/$token")({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        let authorized;
        try {
          const { authorizeTenantC2bCallback } = await import("@/lib/mpesa-callback-auth.server");
          authorized = await authorizeTenantC2bCallback(
            params.tenantId,
            params.shortcode,
            params.token,
          );
        } catch (error) {
          console.error("C2B callback authentication failed", error);
          return Response.json(
            { ResultCode: 1, ResultDesc: "Callback unavailable" },
            { status: 503, headers: { "cache-control": "no-store" } },
          );
        }
        if (!authorized) {
          return Response.json(
            { ResultCode: 1, ResultDesc: "Invalid callback registration" },
            { status: 404, headers: { "cache-control": "no-store" } },
          );
        }

        let body: C2bCallback;
        try {
          const parsed: unknown = await request.json();
          if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
            return Response.json(
              { ResultCode: 1, ResultDesc: "Invalid callback body" },
              { status: 400 },
            );
          }
          body = parsed as C2bCallback;
        } catch {
          return Response.json(
            { ResultCode: 1, ResultDesc: "Invalid callback body" },
            { status: 400 },
          );
        }

        const transactionId = body.TransID?.trim();
        const shortcode = String(body.BusinessShortCode ?? body.ShortCode ?? "");
        const amount = Number(body.TransAmount);
        const occurredAt = body.TransTime ? transactionDate(body.TransTime) : null;
        if (
          !transactionId ||
          transactionId.length > 64 ||
          !/^[A-Z0-9]+$/i.test(transactionId) ||
          shortcode !== params.shortcode ||
          !Number.isFinite(amount) ||
          amount <= 0 ||
          amount > 1_000_000_000 ||
          !occurredAt
        ) {
          return Response.json(
            { ResultCode: 1, ResultDesc: "Invalid transaction details" },
            { status: 400 },
          );
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const tenant = authorized.tenant;
        const { data: duplicate, error: duplicateError } = await supabaseAdmin
          .from("direct_mpesa_transactions")
          .select("id,tenant_id,shortcode")
          .eq("transaction_id", transactionId)
          .maybeSingle();
        if (duplicateError) {
          console.error("C2B duplicate lookup failed", duplicateError.message);
          return Response.json(
            { ResultCode: 1, ResultDesc: "Callback unavailable" },
            { status: 503 },
          );
        }
        if (duplicate) {
          return duplicate.tenant_id === tenant.id && duplicate.shortcode === shortcode
            ? Response.json({ ResultCode: 0, ResultDesc: "Accepted" })
            : Response.json(
                { ResultCode: 1, ResultDesc: "Duplicate transaction" },
                { status: 409 },
              );
        }

        const { normalizePhone } = await import("@/lib/mpesa.server");
        const normalizedPhone = body.MSISDN ? normalizePhone(String(body.MSISDN)) : null;
        const phone =
          normalizedPhone && /^254[17]\d{8}$/.test(normalizedPhone) ? normalizedPhone : null;
        const reference = body.BillRefNumber?.trim() || null;
        let suggestedCustomerId: string | null = null;
        if (reference) {
          const { data: byUsername, error } = await supabaseAdmin
            .from("customers")
            .select("id")
            .eq("tenant_id", tenant.id)
            .eq("customer_type", "pppoe")
            .eq("pppoe_username", reference)
            .maybeSingle();
          if (error) {
            console.error("C2B PPPoE reference lookup failed", error.message);
            return Response.json(
              { ResultCode: 1, ResultDesc: "Callback unavailable" },
              { status: 503 },
            );
          }
          suggestedCustomerId = byUsername?.id ?? null;
        }
        if (!suggestedCustomerId && phone) {
          const { data: matches, error } = await supabaseAdmin
            .from("customers")
            .select("id")
            .eq("tenant_id", tenant.id)
            .eq("customer_type", "pppoe")
            .eq("phone", phone)
            .limit(2);
          if (error) {
            console.error("C2B customer phone lookup failed", error.message);
            return Response.json(
              { ResultCode: 1, ResultDesc: "Callback unavailable" },
              { status: 503 },
            );
          }
          if (matches?.length === 1) suggestedCustomerId = matches[0].id;
        }

        const { error: insertError } = await supabaseAdmin
          .from("direct_mpesa_transactions")
          .insert({
            tenant_id: tenant.id,
            shortcode,
            transaction_id: transactionId,
            transaction_time: occurredAt,
            amount,
            bill_ref_number: reference,
            phone,
            first_name: body.FirstName?.slice(0, 100) ?? null,
            middle_name: body.MiddleName?.slice(0, 100) ?? null,
            last_name: body.LastName?.slice(0, 100) ?? null,
            suggested_customer_id: suggestedCustomerId,
            status: "received",
            raw_payload: body as unknown as Exclude<Json, null>,
          });
        if (insertError) {
          console.error("C2B transaction insert failed", insertError.message);
          return Response.json(
            { ResultCode: 1, ResultDesc: "Could not record transaction" },
            { status: 503 },
          );
        }
        // The money is already recorded, so a failed auto-approval only leaves it for review.
        try {
          const { autoApprovePppoePayment } = await import("@/lib/direct-payment.server");
          await autoApprovePppoePayment(tenant.id, transactionId);
        } catch (error) {
          console.error("C2B automatic approval failed", error);
        }
        return Response.json({ ResultCode: 0, ResultDesc: "Accepted" });
      },
    },
  },
});
