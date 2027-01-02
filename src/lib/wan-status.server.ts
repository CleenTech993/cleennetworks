import { supabaseAdmin } from "@/integrations/supabase/client.server";

/**
 * Records the link a router says it is using and raises one alert per switch. Problems are only
 * logged, so they never stop the heartbeat.
 */
export async function recordWanLink(routerId: string, tenantId: string, reported: string | null) {
  // No value means an older router script; "" means failover is off.
  if (reported === null) return;
  const link = reported === "main" || reported === "backup" ? reported : null;
  const { data: router, error } = await supabaseAdmin
    .from("routers")
    .select("name,wan_active")
    .eq("id", routerId)
    .maybeSingle();
  if (error || !router || router.wan_active === link) return;

  const update = supabaseAdmin
    .from("routers")
    .update({ wan_active: link, wan_changed_at: new Date().toISOString() })
    .eq("id", routerId);
  // Only the request that actually makes the change may alert.
  const { data: changed, error: updateError } = await (
    router.wan_active ? update.eq("wan_active", router.wan_active) : update.is("wan_active", null)
  ).select("id");
  if (updateError) return console.error("Could not save the WAN link", updateError.message);
  // The first "main" report, and turning failover off, are not events.
  if (!changed?.length || !link || (link === "main" && router.wan_active !== "backup")) return;

  const { error: alertError } = await supabaseAdmin.from("inventory_alerts").insert({
    tenant_id: tenantId,
    kind: link === "backup" ? "device_down" : "device_up",
    message:
      link === "backup"
        ? `${router.name}: main internet is down or slow, now using the backup.`
        : `${router.name}: back on the main internet.`,
  });
  if (alertError) console.error("Could not raise a failover alert", alertError.message);
}
