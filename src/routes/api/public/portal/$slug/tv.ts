import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { getRequestHost } from "@tanstack/react-start/server";
import { appHost } from "@/lib/app-host.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { normalizePhone } from "@/lib/mpesa.server";
import { startDarajaStkPush } from "@/lib/daraja.server";
import { pendingPromptBlock, supersedeEarlierPrompts } from "@/lib/stk-retry.server";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit.server";
import { isRandomizedMac, normalizeMac } from "@/lib/tv";
import {
  tenantServiceRestriction,
  tenantServiceRestrictionMessage,
} from "@/lib/platform-billing.server";
import { portalMaintenanceBlock } from "@/lib/maintenance.server";

// Smart-TV registration. A TV cannot show the captive portal, so the customer registers its MAC
// address from a phone, pays for a plan, and the payment callback activates the device. The router
// picks it up on its next sync and authenticates the TV by MAC without showing a captive portal.
const Schema = z.object({
  mac: z.string().min(11).max(40),
  name: z.string().trim().max(60).optional(),
  packageId: z.string().uuid(),
  phone: z.string().min(7).max(20),
  routerId: z.string().uuid().optional(),
});

const BAD_MAC =
  "That doesn't look like a valid MAC address. It has 12 characters (0-9, A-F), e.g. AA:BB:CC:DD:EE:FF.";

export const Route = createFileRoute("/api/public/portal/$slug/tv")({
  server: {
    handlers: {
      // Status of one TV: GET ?mac=AA:BB:...
      GET: async ({ request, params }) => {
        if (!rateLimit(`tvstatus:${params.slug}:${clientIp(request)}`, 20, 60_000))
          return tooManyRequests();
        const url = new URL(request.url);
        const mac = normalizeMac(url.searchParams.get("mac") ?? "");
        if (!mac) return Response.json({ error: BAD_MAC }, { status: 400 });
        // Only the phone number the TV was registered with may query it: a MAC alone is
        // guessable, so requiring both stops status lookups of other people's TVs.
        const phone = normalizePhone(url.searchParams.get("phone") ?? "");
        if (!phone) return Response.json({ error: "Phone number required" }, { status: 400 });

        const { data: tenant } = await supabaseAdmin
          .from("tenants")
          .select("id")
          .eq("slug", params.slug)
          .maybeSingle();
        if (!tenant) return Response.json({ error: "Portal not found" }, { status: 404 });
        const restriction = await tenantServiceRestriction(tenant.id);
        if (restriction) {
          return Response.json(
            { error: tenantServiceRestrictionMessage(restriction) },
            { status: 423 },
          );
        }

        const { data: tv } = await supabaseAdmin
          .from("tv_devices")
          .select("status,expires_at")
          .eq("tenant_id", tenant.id)
          .eq("mac_address", mac)
          .eq("phone", phone)
          .maybeSingle();
        const active =
          !!tv && tv.status === "active" && !!tv.expires_at && new Date(tv.expires_at) > new Date();
        return Response.json({
          registered: !!tv,
          active,
          expires_at: active ? tv!.expires_at : null,
        });
      },

      // Register (or renew) a TV and start the M-Pesa payment.
      POST: async ({ request, params }) => {
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: "Bad JSON" }, { status: 400 });
        }
        const parsed = Schema.safeParse(body);
        if (!parsed.success)
          return Response.json({ error: "Please fill in all fields." }, { status: 400 });

        const mac = normalizeMac(parsed.data.mac);
        if (!mac) return Response.json({ error: BAD_MAC }, { status: 400 });

        const { data: tenant } = await supabaseAdmin
          .from("tenants")
          .select("id,name")
          .eq("slug", params.slug)
          .maybeSingle();
        if (!tenant) return Response.json({ error: "Portal not found" }, { status: 404 });
        const restriction = await tenantServiceRestriction(tenant.id);
        if (restriction) {
          return Response.json(
            { error: tenantServiceRestrictionMessage(restriction) },
            { status: 423 },
          );
        }
        const maintenanceBlock = await portalMaintenanceBlock(
          tenant.id,
          parsed.data.routerId ?? null,
        );
        if (maintenanceBlock) return Response.json({ error: maintenanceBlock }, { status: 423 });

        const { data: pkg } = await supabaseAdmin
          .from("packages")
          .select("id,name,price,kind,active,duration_value,duration_unit")
          .eq("id", parsed.data.packageId)
          .eq("tenant_id", tenant.id)
          .maybeSingle();
        if (!pkg || !pkg.active || (pkg.kind !== "hotspot" && pkg.kind !== "voucher")) {
          return Response.json({ error: "Invalid package" }, { status: 400 });
        }
        if (!pkg.duration_value || !pkg.duration_unit) {
          return Response.json({ error: "This package can't be used for a TV." }, { status: 400 });
        }
        const amount = Math.ceil(Number(pkg.price));
        if (!Number.isFinite(amount) || amount < 1) {
          return Response.json(
            { error: "This package cannot be paid for online." },
            { status: 400 },
          );
        }

        const phone = normalizePhone(parsed.data.phone);
        const now = new Date().toISOString();

        let blocked: string | null;
        try {
          blocked = await pendingPromptBlock(
            tenant.id,
            phone,
            new Date(Date.now() - 10 * 60_000).toISOString(),
          );
        } catch (error) {
          console.error("tv checkout: could not check earlier prompts", error);
          return Response.json({ error: "Could not start the payment." }, { status: 500 });
        }
        if (blocked) return Response.json({ error: blocked }, { status: 409 });

        // Register the device, or update the existing one. Never touch status/expires_at of an
        // existing device here: a renewal must not switch off a TV that is still paid up.
        // A renewal must come from the number the TV was registered with, so someone who only
        // knows the MAC address cannot hijack or alter another customer's TV.
        const { data: existing } = await supabaseAdmin
          .from("tv_devices")
          .select("id,status,phone")
          .eq("tenant_id", tenant.id)
          .eq("mac_address", mac)
          .maybeSingle();
        if (existing?.status === "blocked") {
          return Response.json(
            { error: "This device has been blocked. Contact support." },
            { status: 403 },
          );
        }

        let deviceId = existing?.id;
        if (existing) {
          if (existing.phone !== phone) {
            return Response.json(
              {
                error:
                  "This phone number doesn't match the TV's registration. Use the number the TV was registered with.",
              },
              { status: 403 },
            );
          }
          await supabaseAdmin
            .from("tv_devices")
            .update({
              package_id: pkg.id,
              updated_at: now,
              ...(parsed.data.name ? { name: parsed.data.name } : {}),
            })
            .eq("id", existing.id);
        } else {
          const { data: created, error } = await supabaseAdmin
            .from("tv_devices")
            .insert({
              tenant_id: tenant.id,
              mac_address: mac,
              name: parsed.data.name ?? null,
              phone,
              package_id: pkg.id,
              status: "pending",
            })
            .select("id")
            .single();
          if (error || !created) {
            console.error("tv register failed", error);
            return Response.json(
              { error: "Could not register the TV. Please try again." },
              { status: 500 },
            );
          }
          deviceId = created.id;
        }

        const { data: pay, error: payErr } = await supabaseAdmin
          .from("payments")
          .insert({
            tenant_id: tenant.id,
            package_id: pkg.id,
            phone,
            amount,
            status: "pending",
            tv_device_id: deviceId,
            provider: "daraja",
          })
          .select("id")
          .single();
        if (payErr || !pay) {
          console.error("tv payment insert failed", payErr);
          return Response.json(
            { error: "Could not start the payment. Please try again." },
            { status: 500 },
          );
        }

        try {
          const started = await startDarajaStkPush({
            tenantId: tenant.id,
            amount,
            phone,
            paymentId: pay.id,
            description: `${tenant.name || "Internet"} - ${pkg.name}`,
            accountReference: pkg.name,
            callbackUrl: `https://${appHost(getRequestHost())}/api/public/mpesa/callback/${tenant.id}`,
          });
          const { error: checkoutReferenceError } = await supabaseAdmin
            .from("payments")
            .update({
              checkout_request_id: started.checkoutRequestId,
              merchant_request_id: started.merchantRequestId,
            })
            .eq("id", pay.id);
          if (checkoutReferenceError) {
            console.error(
              "Could not save TV payment status access reference",
              checkoutReferenceError,
            );
            return Response.json(
              { error: "The payment prompt may be active. Please wait before trying again." },
              { status: 503 },
            );
          }
          await supersedeEarlierPrompts(tenant.id, phone, pay.id);
          return Response.json({
            paymentId: pay.id,
            checkoutRequestId: started.checkoutRequestId,
            mac,
            randomizedMac: isRandomizedMac(mac),
            message: "Check your phone for the M-Pesa prompt",
          });
        } catch (e) {
          console.error("tv checkout: STK push failed", e);
          const { error: failError } = await supabaseAdmin
            .from("payments")
            .update({ status: "failed" })
            .eq("id", pay.id)
            .eq("status", "pending");
          if (failError) {
            console.error("Could not close failed TV STK payment", failError);
            return Response.json({ error: "Could not start the M-Pesa prompt." }, { status: 503 });
          }
          return Response.json(
            {
              error: `We couldn't start the M-Pesa prompt. Check the phone number and try again. If it still fails, contact ${tenant.name || "the provider"} to verify the PayBill's Daraja setup.`,
              paymentId: pay.id,
            },
            { status: 502 },
          );
        }
      },
    },
  },
});
