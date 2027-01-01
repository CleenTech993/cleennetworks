import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit.server";
import { isLikelyTv } from "@/lib/tv-detect";

const RECENT_MS = 3 * 60_000;
const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

/** TVs connected to this site that have not been paid for yet. */
export const Route = createFileRoute("/api/public/portal/$slug/tvs")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        if (!rateLimit(`portal-tvs:${params.slug}:${clientIp(request)}`, 20, 60_000))
          return tooManyRequests();
        const routerId = new URL(request.url).searchParams.get("routerId") ?? "";
        if (!/^[0-9a-f-]{36}$/i.test(routerId)) return reply({ error: "Invalid site." }, 400);

        const { data: tenant } = await supabaseAdmin
          .from("tenants")
          .select("id")
          .eq("slug", params.slug)
          .maybeSingle();
        if (!tenant) return reply({ error: "Portal not found." }, 404);

        const { data, error } = await supabaseAdmin
          .from("router_devices")
          .select("mac,hostname")
          .eq("tenant_id", tenant.id)
          .eq("router_id", routerId)
          .eq("authorized", false)
          .eq("blocked", false)
          .gt("last_seen_at", new Date(Date.now() - RECENT_MS).toISOString())
          .limit(200);
        if (error) {
          console.error("TV detection failed", error.message);
          return reply({ error: "Could not look for TVs." }, 503);
        }
        const tvs = (data ?? [])
          .filter((d) => isLikelyTv(d.hostname))
          .slice(0, 10)
          .map((d) => ({ mac: d.mac, name: d.hostname }));
        return reply({ tvs });
      },
    },
  },
});
