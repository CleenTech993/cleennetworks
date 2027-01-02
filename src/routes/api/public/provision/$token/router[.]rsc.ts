import { createFileRoute } from "@tanstack/react-router";
import { getRequestHost } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { appHost } from "@/lib/app-host.server";
import { loginPageMarker } from "@/lib/hotspot-login.server";
import { authenticateBootstrap, isMissingSchema, issueDeviceToken } from "@/lib/router-auth.server";
import { rosVersionFrom } from "@/lib/router-provisioning";
import { toWan2Port } from "@/lib/wan-failover";
import { buildRsc } from "@/lib/router-rsc.server";
import { tooManyRequests } from "@/lib/rate-limit.server";

export const Route = createFileRoute("/api/public/provision/$token/router.rsc")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        // The URL carries the short-lived BOOTSTRAP token. It is only good for fetching this script;
        // the long-lived device token that the router's scheduler uses is minted below.
        const auth = await authenticateBootstrap(request, params.token);
        if (!auth.ok) {
          if (auth.blocked) return tooManyRequests();
          const [status, msg] = auth.expired
            ? [
                410,
                "# This provisioning command has expired. Open Routers in the platform and choose New provisioning command.\n",
              ]
            : [404, "# unknown token\n"];
          return new Response(msg, { status, headers: { "content-type": "text/plain" } });
        }
        const router = auth.router;
        if (router.vendor && router.vendor !== "mikrotik") {
          return new Response(
            `# MikroTik provisioning is not supported for vendor ${router.vendor}. Use its official controller integration.\n`,
            {
              status: 409,
              headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
            },
          );
        }

        // Everything that can fail without side effects happens before the old credential is replaced.
        const { data: tenant } = await supabaseAdmin
          .from("tenants")
          .select("id,name,slug")
          .eq("id", router.tenant_id)
          .single();
        if (!tenant) {
          return new Response("# could not provision this router right now, please retry\n", {
            status: 500,
            headers: { "content-type": "text/plain" },
          });
        }

        let token: string;
        try {
          token = await issueDeviceToken(router.id);
        } catch (e) {
          console.error("provision: could not issue device token", e);
          if (!isMissingSchema(e instanceof Error ? e.message : String(e))) {
            return new Response("# could not provision this router right now, please retry\n", {
              status: 500,
              headers: { "content-type": "text/plain" },
            });
          }
          // The credentials migration has not been applied yet. Provision the way routers were set up
          // before it existed (the router keeps using this token) instead of refusing to set it up.
          console.error(
            "provision: apply migration 20261025010000_router_credentials.sql; using the previous token scheme",
          );
          token = params.token;
        }

        const host = appHost(getRequestHost());
        const portalUrl = `https://${host}/p/${encodeURIComponent(tenant.slug)}`;
        const callbackUrl = `https://${host}/api/public/router/heartbeat/${token}`;
        const loginUrl = `https://${host}/api/public/provision/${token}/login.html`;
        const marker = loginPageMarker({ portalUrl, routerId: router.id });
        const ros = rosVersionFrom(new URL(request.url).searchParams.get("ros"));

        // Mark online on first fetch
        await supabaseAdmin
          .from("routers")
          .update({
            status: "online",
            last_seen_at: new Date().toISOString(),
            public_ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
          })
          .eq("id", router.id);

        const { data: wanRow } = await supabaseAdmin
          .from("routers")
          .select("wan2_interface")
          .eq("id", router.id)
          .maybeSingle();

        const rsc = buildRsc({
          tenantName: tenant.name ?? "ISP",
          portalUrl,
          callbackUrl,
          interfacesUrl: `https://${host}/api/public/router/interfaces/${token}`,
          syncUrl: `https://${host}/api/public/router/sync/${token}${ros === 7 ? "?ros=7" : ""}`,
          voucherSyncUrl: `https://${host}/api/public/router/sync/${token}?vouchers=1`,
          chainUrl: `https://${host}/api/public/router/chain/${token}`,
          loginUrl,
          marker,
          ros,
          wan2: toWan2Port(wanRow?.wan2_interface),
        });

        return new Response(rsc, {
          status: 200,
          headers: {
            "content-type": "text/plain; charset=utf-8",
            "cache-control": "no-store",
          },
        });
      },
    },
  },
});
