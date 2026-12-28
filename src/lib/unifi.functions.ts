import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAal2 } from "@/lib/require-aal2";
import { encryptSecret } from "@/lib/secret-crypto.server";
import { unifiCall, unifiDb, unifiSecretName } from "@/lib/unifi.server";

const SaveSchema = z.object({
  routerId: z.string().uuid(),
  consoleId: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9:_-]{8,200}$/, "Check the console ID."),
  siteName: z.string().trim().min(1).max(128),
  apiKey: z.string().trim().min(10).max(500),
});

/** Saves a UniFi site only after the key has proved it can read that console. */
export const saveUnifiIntegration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAal2])
  .validator((input: z.input<typeof SaveSchema>) => SaveSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: router } = await unifiDb
      .from("routers")
      .select("tenant_id")
      .eq("id", data.routerId)
      .eq("vendor", "ubiquiti")
      .maybeSingle();
    const { data: admin } = router
      ? await unifiDb
          .from("user_roles")
          .select("tenant_id")
          .eq("user_id", context.userId)
          .eq("role", "tenant_admin")
          .eq("tenant_id", router.tenant_id)
          .limit(1)
          .maybeSingle()
      : { data: null };
    if (!router || !admin) throw new Error("Only this ISP's admin can set up its UniFi device.");

    const sites = await unifiCall<{ data: { id: string; name: string }[] }>(
      data.consoleId,
      data.apiKey,
      "/sites?limit=200",
    );
    const site = sites.data.find((s) => s.name.toLowerCase() === data.siteName.toLowerCase());
    if (!site) throw new Error("That site name was not found on the console.");
    // The access points' own MACs identify which ISP a redirected guest belongs to.
    const devices = await unifiCall<{ data: { macAddress: string }[] }>(
      data.consoleId,
      data.apiKey,
      `/sites/${encodeURIComponent(site.id)}/devices?limit=200`,
    );

    const { error } = await unifiDb.from("unifi_integrations").upsert({
      router_id: data.routerId,
      tenant_id: router.tenant_id,
      console_id: data.consoleId,
      site_id: site.id,
      api_key_ciphertext: await encryptSecret(unifiSecretName(data.routerId), data.apiKey),
      device_macs: devices.data.map((d) => d.macAddress.toUpperCase()),
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error("Could not save the UniFi settings.");
    return { devices: devices.data.length };
  });
