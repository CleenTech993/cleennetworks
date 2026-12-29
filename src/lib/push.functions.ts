import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendPush } from "@/lib/push.server";
import { requireSupabaseAal2 } from "@/lib/require-aal2";

// Only real browser push services, so the server can't be made to call arbitrary addresses.
const PUSH_HOSTS =
  /(^|\.)(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;

const Schema = z.object({
  tenantId: z.string().uuid(),
  endpoint: z
    .string()
    .url()
    .max(1000)
    .refine((v) => v.startsWith("https://") && PUSH_HOSTS.test(new URL(v).hostname)),
  p256dh: z.string().min(1).max(200),
  auth: z.string().min(1).max(100),
});

export const getPushPublicKey = createServerFn({ method: "GET" }).handler(
  async () => process.env.VAPID_PUBLIC_KEY ?? null,
);

export const savePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAal2])
  .validator((input: unknown) => Schema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: role } = await supabaseAdmin
      .from("user_roles")
      .select("tenant_id")
      .eq("user_id", context.userId)
      .eq("tenant_id", data.tenantId)
      .limit(1)
      .maybeSingle();
    if (!role) throw new Error("You are not part of this team.");
    const { error } = await supabaseAdmin.from("push_subscriptions").upsert({
      endpoint: data.endpoint,
      tenant_id: data.tenantId,
      user_id: context.userId,
      p256dh: data.p256dh,
      auth: data.auth,
    });
    if (error) throw new Error("Could not turn on notifications.");

    const failure = await sendPush(data, "Notifications are working on this device.", "test");
    if (failure) throw new Error(`Saved, but the test alert failed: ${failure}`);
  });
