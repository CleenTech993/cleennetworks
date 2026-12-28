import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { decryptSecret } from "@/lib/secret-crypto.server";

// UniFi Network Integration API, reached through Ubiquiti's cloud connector so that ISPs do not
// have to expose their console to the internet.
export const unifiDb = supabaseAdmin as unknown as SupabaseClient;
export const unifiSecretName = (routerId: string) => `unifi:${routerId}:api_key`;

export async function unifiCall<T>(
  consoleId: string,
  apiKey: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const url = `https://api.ui.com/v1/connector/consoles/${encodeURIComponent(consoleId)}/proxy/network/integration/v1${path}`;
  const res = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: {
      "X-API-KEY": apiKey,
      accept: "application/json",
      ...(body ? { "content-type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`UniFi rejected the request (HTTP ${res.status}).`);
  return (await res.json()) as T;
}

/**
 * Lets a device online for whatever is left of its paid time. Returns false when the router is not a
 * UniFi site or the device has no active payment, so it is safe to call for any visitor.
 */
export async function authorizeUnifiGuest(routerId: string, mac: string): Promise<boolean> {
  const { data: site } = await unifiDb
    .from("unifi_integrations")
    .select("tenant_id,console_id,site_id,api_key_ciphertext")
    .eq("router_id", routerId)
    .maybeSingle();
  if (!site) return false;

  const { data: paid, error } = await unifiDb
    .from("payments")
    .select("expires_at")
    .eq("tenant_id", site.tenant_id)
    .eq("router_id", routerId)
    .eq("bound_mac", mac)
    .eq("status", "success")
    .gt("expires_at", new Date().toISOString())
    .order("expires_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("Could not check the device's payment.");
  if (!paid) return false;

  const apiKey = await decryptSecret(unifiSecretName(routerId), site.api_key_ciphertext);
  const base = `/sites/${encodeURIComponent(site.site_id)}/clients`;
  const found = await unifiCall<{ data: { id: string }[] }>(
    site.console_id,
    apiKey,
    `${base}?filter=${encodeURIComponent(`macAddress.eq('${mac.toLowerCase()}')`)}`,
  );
  const client = found.data[0];
  if (!client) throw new Error("The device is not connected to the UniFi Wi-Fi.");
  await unifiCall(site.console_id, apiKey, `${base}/${encodeURIComponent(client.id)}/actions`, {
    action: "AUTHORIZE_GUEST_ACCESS",
    timeLimitMinutes: Math.max(1, Math.ceil((Date.parse(paid.expires_at) - Date.now()) / 60_000)),
  });
  return true;
}
