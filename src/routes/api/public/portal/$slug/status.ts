import { createFileRoute } from "@tanstack/react-router";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit.server";
import { z } from "zod";
import { isHotspotPackageKind } from "@/lib/devices";

const PhoneSchema = z.string().trim().min(7).max(24);
const StatusBodySchema = z.object({ action: z.literal("request"), phone: PhoneSchema }).strict();

const unavailable = "We could not send the code right now. Please contact your provider.";

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

export const Route = createFileRoute("/api/public/portal/$slug/status")({
  server: {
    handlers: {
      GET: async () => reply({ error: "Phone verification is required." }, 405),
      POST: async ({ request, params }) => {
        const ip = clientIp(request);
        if (!rateLimit(`status:${params.slug}:${ip}`, 10, 15 * 60_000)) return tooManyRequests();
        let raw: unknown;
        try {
          const text = await request.text();
          if (text.length > 2048) return reply({ error: "Invalid request." }, 413);
          raw = JSON.parse(text);
        } catch {
          return reply({ error: "Invalid request." }, 400);
        }
        const parsed = StatusBodySchema.safeParse(raw);
        if (!parsed.success) return reply({ error: "Invalid request." }, 400);
        const { normalizePhone } = await import("@/lib/mpesa.server");
        const phone = normalizePhone(parsed.data.phone);
        if (!/^254[17]\d{8}$/.test(phone)) return reply({ error: "Invalid phone number." }, 400);

        const [{ supabaseAdmin }, { loadTenantServiceSecrets }] = await Promise.all([
          import("@/integrations/supabase/client.server"),
          import("@/lib/tenant-service-secrets.server"),
        ]);
        const { data: tenant, error: tenantError } = await supabaseAdmin
          .from("tenants")
          .select("id")
          .eq("slug", params.slug)
          .maybeSingle();
        if (tenantError) {
          console.error("Portal status tenant lookup failed", tenantError.message);
          return reply({ error: unavailable }, 503);
        }
        if (!tenant) return reply({ error: "Portal not found." }, 404);

        let secrets;
        try {
          secrets = await loadTenantServiceSecrets(tenant.id);
        } catch (error) {
          console.error("Portal status SMS credentials could not be loaded", error);
          return reply({ error: unavailable }, 503);
        }
        if (!secrets.AT_USERNAME || !secrets.AT_API_KEY) {
          return reply({ error: unavailable }, 503);
        }

        if (!rateLimit(`status-phone:${params.slug}:${phone}`, 3, 15 * 60_000))
          return tooManyRequests();
        // The code is only ever texted to the number that paid, never returned to the browser.
        const { data: payments, error: paymentError } = await supabaseAdmin
          .from("payments")
          .select("mpesa_receipt,expires_at,package_id")
          .eq("tenant_id", tenant.id)
          .eq("phone", phone)
          .eq("status", "success")
          .gt("expires_at", new Date().toISOString())
          .order("expires_at", { ascending: false })
          .limit(10);
        const { data: packages, error: packageError } = await supabaseAdmin
          .from("packages")
          .select("id,kind")
          .eq("tenant_id", tenant.id);
        if (paymentError || packageError) {
          console.error(
            "Portal access code lookup failed",
            (paymentError ?? packageError)?.message,
          );
          return reply({ error: unavailable }, 503);
        }
        const hotspot = new Set(
          (packages ?? []).filter((p) => isHotspotPackageKind(p.kind)).map((p) => p.id),
        );
        const active = (payments ?? []).find(
          (p) => p.mpesa_receipt && p.package_id && hotspot.has(p.package_id),
        );
        // Same answer whether or not there is a plan, so numbers cannot be probed.
        if (!active?.expires_at) return reply({ sent: true });

        const until = new Date(active.expires_at).toLocaleString("en-KE", {
          timeZone: "Africa/Nairobi",
          dateStyle: "medium",
          timeStyle: "short",
        });
        const { sendSms } = await import("@/lib/sms.server");
        const result = await sendSms(
          tenant.id,
          [`+${phone}`],
          `Your Wi-Fi access code is ${active.mpesa_receipt}, valid until ${until}. Enter it under Reconnect.`,
        );
        if (!result.ok) {
          console.error("Portal access code SMS failed", result.error);
          return reply({ error: unavailable }, 503);
        }
        return reply({ sent: true });
      },
    },
  },
});
