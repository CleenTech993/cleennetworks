import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { DeviceRecord } from "@/lib/devices";

type Details = { phone: string | null; package_name: string | null };

/**
 * Keeps public.sessions in step with a router's hotspot device report: opens a session when a device
 * signs in, updates its traffic, and closes it when the device is gone. Logging problems are only
 * reported, so they never stop the rest of the report being processed.
 */
export async function logHotspotSessions(
  tenantId: string,
  routerId: string,
  records: DeviceRecord[],
  details: (record: DeviceRecord) => Promise<Details>,
) {
  const { data: open, error } = await supabaseAdmin
    .from("sessions")
    .select("id,mac_address,bytes_in,bytes_out")
    .eq("router_id", routerId)
    .eq("status", "active");
  if (error) return console.error("Could not read open sessions", error.message);

  const now = new Date().toISOString();
  const openByMac = new Map((open ?? []).map((s) => [s.mac_address, s]));
  const ended: string[] = [];

  for (const r of records.filter((x) => x.authorized)) {
    const current = openByMac.get(r.mac);
    openByMac.delete(r.mac);
    const bytesIn = Number(r.bytesIn ?? current?.bytes_in ?? 0);
    const bytesOut = Number(r.bytesOut ?? current?.bytes_out ?? 0);
    // Router counters only fall when the device has signed in again.
    const restarted =
      current && (bytesIn < (current.bytes_in ?? 0) || bytesOut < (current.bytes_out ?? 0));

    if (current && !restarted) {
      const { error: updateError } = await supabaseAdmin
        .from("sessions")
        .update({ ip_address: r.ip, bytes_in: bytesIn, bytes_out: bytesOut })
        .eq("id", current.id);
      if (updateError) console.error("Could not update a session", updateError.message);
      continue;
    }
    if (current) ended.push(current.id);
    const { error: insertError } = await supabaseAdmin.from("sessions").insert({
      tenant_id: tenantId,
      router_id: routerId,
      mac_address: r.mac,
      ip_address: r.ip,
      bytes_in: bytesIn,
      bytes_out: bytesOut,
      started_at: new Date(Date.now() - (r.activeUptimeSeconds ?? 0) * 1000).toISOString(),
      ...(await details(r)),
    });
    if (insertError) console.error("Could not start a session", insertError.message);
  }

  ended.push(...[...openByMac.values()].map((s) => s.id));
  if (ended.length) {
    const { error: endError } = await supabaseAdmin
      .from("sessions")
      .update({ status: "ended", ended_at: now })
      .in("id", ended);
    if (endError) console.error("Could not close sessions", endError.message);
  }
}
