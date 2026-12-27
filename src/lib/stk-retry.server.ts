// Decides whether a customer may be sent a new M-Pesa prompt while an earlier one is still pending.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { queryDarajaStkPush } from "@/lib/daraja.server";
import { markPaymentFailed } from "@/lib/payment-settle.server";
import { STK_RETRY_WAIT_MS } from "@/lib/stk-result";

/**
 * Returns null when a new prompt may be sent, otherwise the message explaining why not.
 * Only the newest pending prompt is checked, with a single M-Pesa query: earlier ones are closed by
 * supersedeEarlierPrompts when their replacement goes out.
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
    .limit(1);
  if (error) throw error;

  const latest = pending?.[0];
  if (!latest) return null;
  const wait = STK_RETRY_WAIT_MS - (Date.now() - Date.parse(latest.created_at));
  if (wait > 0) {
    return `A prompt was just sent to this number. Check your phone, or send a new one in ${Math.ceil(wait / 1000)} seconds.`;
  }
  if (!latest.checkout_request_id) return null;

  let result: Awaited<ReturnType<typeof queryDarajaStkPush>>;
  try {
    result = await queryDarajaStkPush(tenantId, latest.checkout_request_id);
  } catch (queryError) {
    // Network trouble at M-Pesa must not stop the customer trying again.
    console.warn("Could not check an earlier STK prompt before retrying", queryError);
    return null;
  }
  if (result.resultCode === "0") {
    return "Your earlier payment went through, so don't pay again. Use the M-Pesa code from your SMS to reconnect.";
  }
  if (result.resultCode !== null) {
    await markPaymentFailed(latest.id, {
      source: "daraja_stk_query",
      resultCode: result.resultCode,
      resultDescription: result.resultDescription ?? "",
    });
  }
  return null;
}

/**
 * Closes the pending prompts a new one has replaced. M-Pesa cannot recall a prompt, so a late
 * confirmation for a replaced payment is still settled (settlePayment accepts "failed").
 * Call only after the new prompt was accepted.
 */
export async function supersedeEarlierPrompts(
  tenantId: string,
  phone: string,
  newPaymentId: string,
): Promise<void> {
  const { error } = await supabaseAdmin
    .from("payments")
    .update({ status: "failed", raw_callback: { source: "superseded", replacedBy: newPaymentId } })
    .eq("tenant_id", tenantId)
    .eq("phone", phone)
    .eq("provider", "daraja")
    .eq("status", "pending")
    .is("customer_invoice_id", null)
    .neq("id", newPaymentId);
  // The new prompt is already on its way, so a failure here must not fail the request.
  if (error) console.error("Could not close replaced STK prompts", error);
}
