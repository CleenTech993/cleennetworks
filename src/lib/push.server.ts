import { buildPushPayload } from "@block65/webcrypto-web-push";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

/** Pop-up alert to every subscribed device of the tenant's current team. Never throws. */
export async function sendTenantPush(tenantId: string, body: string, tag: string): Promise<void> {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) return;

  try {
    const [{ data: subs }, { data: roles }] = await Promise.all([
      supabaseAdmin.from("push_subscriptions").select("*").eq("tenant_id", tenantId),
      supabaseAdmin.from("user_roles").select("user_id").eq("tenant_id", tenantId),
    ]);
    const team = new Set((roles ?? []).map((r) => r.user_id));
    await Promise.allSettled(
      (subs ?? [])
        .filter((s) => team.has(s.user_id))
        .map(async (s) => {
          const payload = await buildPushPayload(
            {
              data: JSON.stringify({ title: "NetGrid alert", body, tag, url: "/tenant" }),
              options: { ttl: 3600, urgency: "high" },
            },
            {
              endpoint: s.endpoint,
              expirationTime: null,
              keys: { p256dh: s.p256dh, auth: s.auth },
            },
            { subject, publicKey, privateKey },
          );
          const res = await fetch(s.endpoint, {
            ...payload,
            redirect: "error",
            signal: AbortSignal.timeout(5000),
          } as RequestInit);
          // The browser has dropped this subscription.
          if (res.status === 404 || res.status === 410) {
            await supabaseAdmin.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
          } else if (!res.ok) console.error("Push rejected", res.status);
        }),
    );
  } catch (error) {
    console.error("Could not send push alerts", error);
  }
}
