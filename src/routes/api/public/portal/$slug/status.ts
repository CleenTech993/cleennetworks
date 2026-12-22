import { createFileRoute } from "@tanstack/react-router";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit.server";
import { z } from "zod";

const PhoneSchema = z.string().trim().min(7).max(24);
const StatusBodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("request"), phone: PhoneSchema }).strict(),
  z
    .object({ action: z.literal("verify"), phone: PhoneSchema, code: z.string().regex(/^\d{6}$/) })
    .strict(),
]);

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

export const Route = createFileRoute("/api/public/portal/$slug/status")({
  server: {
    handlers: {
      GET: async () => reply({ error: "Phone verification is required." }, 405),
      POST: async ({ request, params }) => {
        const ip = clientIp(request);
        if (!rateLimit(`status:${params.slug}:${ip}`, 10, 15 * 60_000))
          return tooManyRequests();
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
          return reply({ error: "Status verification is temporarily unavailable." }, 503);
        }
        if (!tenant) return reply({ error: "Portal not found." }, 404);

        let secrets;
        try {
          secrets = await loadTenantServiceSecrets(tenant.id);
        } catch (error) {
          console.error("Portal status SMS credentials could not be loaded", error);
          return reply({ error: "Status verification is temporarily unavailable." }, 503);
        }
        if (!secrets.AT_USERNAME || !secrets.AT_API_KEY) {
          return reply({ error: "Status verification is temporarily unavailable." }, 503);
        }

        if (parsed.data.action === "request") {
          if (!rateLimit(`status-phone:${params.slug}:${phone}`, 3, 15 * 60_000))
            return tooManyRequests();
          const { data: payment, error: paymentError } = await supabaseAdmin
            .from("payments")
            .select("id")
            .eq("tenant_id", tenant.id)
            .eq("phone", phone)
            .limit(1)
            .maybeSingle();
          if (paymentError) {
            console.error("Portal status phone lookup failed", paymentError.message);
            return reply({ error: "Status verification is temporarily unavailable." }, 503);
          }
          if (!payment) return reply({ sent: true });

          const { generatePortalStatusCode, hashPortalStatusCode } = await import(
            "@/lib/portal-status-otp.server"
          );
          const code = generatePortalStatusCode();
          const expiresAt = new Date(Date.now() + 5 * 60_000).toISOString();
          const codeHash = await hashPortalStatusCode(secrets.AT_API_KEY, tenant.id, phone, code);
          const { error: challengeError } = await supabaseAdmin
            .from("portal_status_otp_challenges")
            .upsert(
              {
                tenant_id: tenant.id,
                phone,
                code_hash: codeHash,
                attempts: 0,
                expires_at: expiresAt,
                consumed_at: null,
                created_at: new Date().toISOString(),
              },
              { onConflict: "tenant_id,phone" },
            );
          if (challengeError) {
            console.error("Portal status challenge save failed", challengeError.message);
            return reply({ error: "Status verification is temporarily unavailable." }, 503);
          }

          const { sendSms } = await import("@/lib/sms.server");
          const result = await sendSms(
            tenant.id,
            [`+${phone}`],
            `Your internet status verification code is ${code}. It expires in five minutes.`,
          );
          if (!result.ok) {
            await supabaseAdmin
              .from("portal_status_otp_challenges")
              .update({ consumed_at: new Date().toISOString() })
              .eq("tenant_id", tenant.id)
              .eq("phone", phone);
            console.error("Portal status verification SMS failed", result.error);
            return reply({ error: "Status verification is temporarily unavailable." }, 503);
          }
          return reply({ sent: true });
        }

        if (!rateLimit(`status-verify:${params.slug}:${phone}:${ip}`, 5, 15 * 60_000))
          return tooManyRequests();
        const now = new Date().toISOString();
        const { data: challenge, error: challengeError } = await supabaseAdmin
          .from("portal_status_otp_challenges")
          .select("tenant_id,phone,code_hash,attempts,expires_at,consumed_at")
          .eq("tenant_id", tenant.id)
          .eq("phone", phone)
          .gt("expires_at", now)
          .is("consumed_at", null)
          .maybeSingle();
        if (challengeError) {
          console.error("Portal status challenge lookup failed", challengeError.message);
          return reply({ error: "Status verification is temporarily unavailable." }, 503);
        }
        if (!challenge || challenge.attempts >= 5) {
          return reply({ error: "The code is invalid or expired." }, 400);
        }

        const nextAttempts = challenge.attempts + 1;
        const { data: attempt, error: attemptError } = await supabaseAdmin
          .from("portal_status_otp_challenges")
          .update({
            attempts: nextAttempts,
            ...(nextAttempts >= 5 ? { consumed_at: now } : {}),
          })
          .eq("tenant_id", tenant.id)
          .eq("phone", phone)
          .eq("attempts", challenge.attempts)
          .is("consumed_at", null)
          .select("phone")
          .maybeSingle();
        if (attemptError || !attempt) {
          if (attemptError) console.error("Portal status attempt update failed", attemptError.message);
          return reply({ error: "The code is invalid or expired." }, 400);
        }

        const { hashPortalStatusCode } = await import("@/lib/portal-status-otp.server");
        const expectedHash = await hashPortalStatusCode(
          secrets.AT_API_KEY,
          tenant.id,
          phone,
          parsed.data.code,
        );
        if (expectedHash !== challenge.code_hash) {
          return reply({ error: "The code is invalid or expired." }, 400);
        }

        if (nextAttempts < 5) {
          const { error: consumeError } = await supabaseAdmin
            .from("portal_status_otp_challenges")
            .update({ consumed_at: now })
            .eq("tenant_id", tenant.id)
            .eq("phone", phone)
            .is("consumed_at", null);
          if (consumeError) {
            console.error("Portal status challenge consumption failed", consumeError.message);
            return reply({ error: "Status verification is temporarily unavailable." }, 503);
          }
        }

        const { data: payments, error: paymentsError } = await supabaseAdmin
          .from("payments")
          .select("status,expires_at")
          .eq("tenant_id", tenant.id)
          .eq("phone", phone)
          .order("created_at", { ascending: false })
          .limit(10);
        if (paymentsError) {
          console.error("Portal status payment lookup failed", paymentsError.message);
          return reply({ error: "Status verification is temporarily unavailable." }, 503);
        }
        const activeRow = (payments ?? []).find(
          (payment) =>
            payment.status === "success" &&
            payment.expires_at &&
            new Date(payment.expires_at) > new Date(),
        );
        return reply({ active: activeRow ? { expires_at: activeRow.expires_at } : null });
      },
    },
  },
});
