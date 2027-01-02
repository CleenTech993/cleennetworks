// Automatic approval of direct PayBill/Till payments that Safaricom has confirmed to us.
// A pasted code or SMS is never proof on its own: it must match a captured C2B transaction.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { expiryFrom } from "@/lib/duration";
import { tenantServiceRestriction } from "@/lib/platform-billing.server";
import { renewedExpiry } from "@/lib/pppoe";

const REDEEM_WINDOW_MS = 24 * 60 * 60_000;
const STK_SETTLE_MS = 2 * 60_000;

/**
 * Renews a PPPoE account when the account number is its username and the amount is exact.
 * Anything else stays "received" for staff review.
 */
export async function autoApprovePppoePayment(tenantId: string, receipt: string): Promise<boolean> {
  const { data: tx, error } = await supabaseAdmin
    .from("direct_mpesa_transactions")
    .select("id,amount,status,bill_ref_number")
    .eq("tenant_id", tenantId)
    .eq("transaction_id", receipt)
    .maybeSingle();
  if (error) throw error;
  if (!tx || tx.status !== "received" || !tx.bill_ref_number) return false;

  const { data: customer, error: customerError } = await supabaseAdmin
    .from("customers")
    .select("id,package_id,expires_at")
    .eq("tenant_id", tenantId)
    .eq("customer_type", "pppoe")
    .eq("pppoe_username", tx.bill_ref_number)
    .maybeSingle();
  if (customerError) throw customerError;
  if (!customer) return false;

  // An STK prompt in progress for this account settles through its own callback.
  const { data: prompt, error: promptError } = await supabaseAdmin
    .from("payments")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("customer_id", customer.id)
    .in("status", ["pending", "processing"])
    .gte("created_at", new Date(Date.now() - STK_SETTLE_MS).toISOString())
    .limit(1)
    .maybeSingle();
  if (promptError) throw promptError;
  if (prompt) return false;
  if (await tenantServiceRestriction(tenantId)) return false;

  const { data: invoice, error: invoiceError } = await supabaseAdmin
    .from("customer_invoices")
    .select("package_id,amount,duration_value,duration_unit")
    .eq("tenant_id", tenantId)
    .eq("customer_id", customer.id)
    .in("status", ["pending", "overdue"])
    .order("issued_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (invoiceError) throw invoiceError;
  const packageId = invoice?.package_id ?? customer.package_id;
  if (!packageId) return false;

  const { data: pkg, error: packageError } = await supabaseAdmin
    .from("packages")
    .select("id,kind,active,price,duration_value,duration_unit")
    .eq("id", packageId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (packageError) throw packageError;
  if (!pkg || pkg.kind !== "pppoe" || (!invoice && !pkg.active)) return false;

  const due = invoice ? Number(invoice.amount) : Math.ceil(Number(pkg.price));
  const value = invoice?.duration_value ?? pkg.duration_value;
  const unit = invoice?.duration_unit ?? pkg.duration_unit;
  if (Number(tx.amount) !== due || !value || !unit) return false;

  const { error: approveError } = await supabaseAdmin.rpc("approve_direct_mpesa_transaction", {
    p_transaction_id: tx.id,
    p_tenant_id: tenantId,
    p_customer_id: customer.id,
    p_package_id: pkg.id,
    p_expires_at: renewedExpiry(customer.expires_at, value, unit),
    p_reviewed_by: null as unknown as string,
  });
  if (approveError) throw approveError;
  return true;
}

/**
 * Turns a captured payment into hotspot access. Returns null when there is nothing to redeem,
 * otherwise the outcome with a reason the customer can act on.
 */
export async function redeemDirectHotspotPayment(input: {
  tenantId: string;
  receipt: string;
  routerId: string | null;
}): Promise<{ redeemed: true } | { redeemed: false; reason: string } | null> {
  const { data: tx, error } = await supabaseAdmin
    .from("direct_mpesa_transactions")
    .select("amount,status,phone,transaction_time")
    .eq("tenant_id", input.tenantId)
    .eq("transaction_id", input.receipt)
    .maybeSingle();
  if (error) throw error;
  if (!tx || tx.status !== "received") return null;
  if (Date.now() - Date.parse(tx.transaction_time) > REDEEM_WINDOW_MS) {
    return { redeemed: false, reason: "This payment is over 24 hours old. Contact your provider." };
  }

  let prompts = supabaseAdmin
    .from("payments")
    .select("id")
    .eq("tenant_id", input.tenantId)
    .eq("amount", tx.amount)
    .in("status", ["pending", "processing"])
    .gte("created_at", new Date(Date.now() - STK_SETTLE_MS).toISOString());
  if (tx.phone) prompts = prompts.eq("phone", tx.phone);
  const { data: prompt, error: promptError } = await prompts.limit(1).maybeSingle();
  if (promptError) throw promptError;
  if (prompt) return { redeemed: false, reason: "Still confirming. Try again in two minutes." };

  const { data: packages, error: packageError } = await supabaseAdmin
    .from("packages")
    .select("id,kind,price,duration_value,duration_unit")
    .eq("tenant_id", input.tenantId)
    .eq("active", true)
    .in("kind", ["hotspot", "voucher"]);
  if (packageError) throw packageError;
  const matches = (packages ?? []).filter(
    (pkg) => Math.ceil(Number(pkg.price)) === Number(tx.amount),
  );
  const pkg = matches.length === 1 ? matches[0] : null;
  if (!pkg?.duration_value || !pkg.duration_unit) {
    return {
      redeemed: false,
      reason: "Payment received, but the amount does not match one package. Contact your provider.",
    };
  }

  const { error: redeemError } = await supabaseAdmin.rpc("redeem_direct_hotspot_payment", {
    p_tenant_id: input.tenantId,
    p_receipt: input.receipt,
    p_package_id: pkg.id,
    p_router_id: input.routerId as string,
    p_expires_at: expiryFrom(pkg.duration_value, pkg.duration_unit),
  });
  if (redeemError) throw redeemError;
  return { redeemed: true };
}
