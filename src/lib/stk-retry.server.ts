// Decides whether a customer may be sent a new M-Pesa prompt while an earlier one is still pending.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { queryDarajaStkPush } from "@/lib/daraja.server";
import { markPaymentFailed } from "@/lib/payment-settle.server";

/** A prompt stays on the phone for about a minute, so a new one is not sent before then. */
export const STK_RETRY_WAIT_MS = 60_000;

/**
 * Returns null when a new prompt may be sent, otherwise the message explaining why not.
 * An earlier payment that M-Pesa has not answered for stays pending, so it is still honoured if its
 * confirmation arrives late.
 */
export async function pendingPromptBlock(
  tenantId: string,
  phone: string,
  since: string,
): Promise<string | null> {
  const { data: pending, error } = await supabaseAdmin
    .from("payments")
    .select("id,created_at,checkout_request_id")
    .eq("tenant_id", tenantId)
    .eq("phone", phone)
    .eq("provider", "daraja")
    .eq("status", "pending")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(3);
  if (error) throw error;

  for (const [index, payment] of (pending ?? []).entries()) {
    const wait = STK_RETRY_WAIT_MS - (Date.now() - Date.parse(payment.created_at));
    if (index === 0 && wait > 0) {
      return `A prompt was just sent to this number. Check your phone, or send a new one in ${Math.ceil(wait / 1000)} seconds.`;
    }
    if (!payment.checkout_request_id) continue;

    let resultCode: string | null = null;
    try {
      resultCode = (await queryDarajaStkPush(tenantId, payment.checkout_request_id)).resultCode;
    } catch (queryError) {
      // Network trouble at M-Pesa must not stop the customer trying again.
      console.warn("Could not check an earlier STK prompt before retrying", queryError);
    }
    if (resultCode === "0") {
      return "Your earlier payment went through, so don't pay again. Use the M-Pesa code from your SMS to reconnect.";
    }
    if (resultCode !== null) {
      await markPaymentFailed(payment.id, { source: "daraja_stk_query", resultCode });
    }
  }
  return null;
}
