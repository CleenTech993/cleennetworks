import { buildPushPayload } from "@block65/webcrypto-web-push";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

type Subscription = { endpoint: string; p256dh: string; auth: string };

/** Sends one pop-up. Returns null on success, otherwise why it failed. */
export async function sendPush(sub: Subscription, body: string, tag: string) {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) return "the VAPID settings are missing";

  try {
    const payload = await buildPushPayload(
      {
        data: JSON.stringify({ title: "NetGrid alert", body, tag, url: "/tenant" }),
        options: { ttl: 3600, urgency: "high" },
      },
      {
        endpoint: sub.endpoint,
        expirationTime: null,
        keys: { p256dh: sub.p256dh, auth: sub.auth },
      },
      { subject, publicKey, privateKey },
    );
    const res = await fetch(sub.endpoint, {
      ...payload,
      // Cloudflare Workers only supports "follow" and "manual".
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
    } as RequestInit);
    if (res.ok) return null;
    // The browser has dropped this subscription.
    if (res.status === 404 || res.status === 410) {
      await supabaseAdmin.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
    }
    console.error("Push rejected", res.status);
    return `the push service answered ${res.status}`;
  } catch (error) {
    console.error("Could not send push alert", error);
    return error instanceof Error ? error.message : "unknown error";
  }
}

/** Pop-up alert to every subscribed device of the tenant's current team. Never throws. */
export async function sendTenantPush(tenantId: string, body: string, tag: string): Promise<void> {
  try {
    const [{ data: subs }, { data: roles }] = await Promise.all([
      supabaseAdmin.from("push_subscriptions").select("*").eq("tenant_id", tenantId),
      supabaseAdmin.from("user_roles").select("user_id").eq("tenant_id", tenantId),
    ]);
    const team = new Set((roles ?? []).map((r) => r.user_id));
    await Promise.allSettled(
      (subs ?? []).filter((s) => team.has(s.user_id)).map((s) => sendPush(s, body, tag)),
    );
  } catch (error) {
    console.error("Could not send push alerts", error);
  }
}
