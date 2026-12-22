import { tenantC2bCallbackToken } from "@/lib/daraja-callback-token";

export async function authorizeTenantC2bCallback(
  tenantId: string,
  shortcode: string,
  token: string,
) {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId) ||
    !/^\d{5,20}$/.test(shortcode) ||
    !/^[0-9a-f]{64}$/.test(token)
  ) {
    return null;
  }

  const [{ supabaseAdmin }, { loadTenantServiceSecrets }] = await Promise.all([
    import("@/integrations/supabase/client.server"),
    import("@/lib/tenant-service-secrets.server"),
  ]);
  const { data: tenant, error } = await supabaseAdmin
    .from("tenants")
    .select("id,mpesa_paybill,mpesa_till")
    .eq("id", tenantId)
    .maybeSingle();
  if (error) {
    console.error("C2B callback tenant lookup failed", error.message);
    throw new Error("Could not authorize the payment callback.");
  }
  if (!tenant) return null;

  const secrets = await loadTenantServiceSecrets(tenant.id);
  const allowedShortcodes = [tenant.mpesa_paybill, tenant.mpesa_till, secrets.MPESA_SHORTCODE]
    .filter((value): value is string => Boolean(value?.trim()))
    .map((value) => value.trim());
  if (!allowedShortcodes.includes(shortcode) || !secrets.MPESA_CONSUMER_SECRET) return null;

  const expected = await tenantC2bCallbackToken(
    tenant.id,
    shortcode,
    secrets.MPESA_CONSUMER_SECRET,
  );
  return expected === token ? { tenant, secrets } : null;
}