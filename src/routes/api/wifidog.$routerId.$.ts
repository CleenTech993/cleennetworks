import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { normalizeMac } from "@/lib/tv";
import { wifidogAuthUrl } from "@/lib/wifidog";

const text = (body: string, status = 200) =>
  new Response(body, { status, headers: { "cache-control": "no-store" } });
const redirect = (location: string) =>
  new Response(null, { status: 302, headers: { location, "cache-control": "no-store" } });

async function hasPaid(tenantId: string, routerId: string, mac: string) {
  const { data, error } = await supabaseAdmin
    .from("payments")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("router_id", routerId)
    .eq("bound_mac", mac)
    .eq("status", "success")
    .gt("expires_at", new Date().toISOString())
    .limit(1);
  if (error) throw new Error(error.message);
  return data.length > 0;
}

// Portal server URL to enter in Ruijie Cloud: https://<app>/api/wifidog/<router id>/
export const Route = createFileRoute("/api/wifidog/$routerId/$")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const action = (params._splat ?? "").split("/")[0];
        if (action === "ping") return text("Pong");
        if (action === "portal") return text("You're connected. You can close this page.");

        const query = new URL(request.url).searchParams;
        const mac = normalizeMac(query.get("mac") ?? "");
        if (!/^[0-9a-f-]{36}$/i.test(params.routerId) || !mac) return text("Auth: 0", 400);
        const { data: router } = await supabaseAdmin
          .from("routers")
          .select("id,tenant_id")
          .eq("id", params.routerId)
          .eq("vendor", "ruijie_reyee")
          .maybeSingle();
        if (!router) return text("Auth: 0", 404);

        // Asked at sign-in and then repeatedly, so an expired plan is cut off by the next check.
        if (action === "auth") {
          const paid = await hasPaid(router.tenant_id, router.id, mac);
          return text(`Auth: ${paid ? 1 : 0}`);
        }
        if (action !== "login") return text("Not found", 404);

        const gateway = wifidogAuthUrl(query.get("gw_address"), query.get("gw_port"), mac);
        if (!gateway) return text("Reconnect to the Wi-Fi and try again.", 400);
        if (await hasPaid(router.tenant_id, router.id, mac)) return redirect(gateway);
        const { data: tenant } = await supabaseAdmin
          .from("tenants")
          .select("slug")
          .eq("id", router.tenant_id)
          .single();
        const next = new URLSearchParams({
          router: router.id,
          mac,
          unifi: "1",
          wd: `/api/wifidog/${router.id}/login?${query}`,
        });
        return redirect(`/p/${tenant?.slug}?${next}`);
      },
    },
  },
});
