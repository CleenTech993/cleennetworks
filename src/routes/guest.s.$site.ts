import { createFileRoute } from "@tanstack/react-router";
import { authorizeUnifiGuest, unifiDb } from "@/lib/unifi.server";
import { normalizeMac } from "@/lib/tv";

// UniFi's "External Portal Server" sends guests to /guest/s/<site>/?id=<device>&ap=<access point>.
export const Route = createFileRoute("/guest/s/$site")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const query = new URL(request.url).searchParams;
        const mac = normalizeMac(query.get("id") ?? "");
        const ap = normalizeMac(query.get("ap") ?? "");
        if (!mac || !ap)
          return new Response("Reconnect to the Wi-Fi and try again.", { status: 400 });

        const { data: sites } = await unifiDb
          .from("unifi_integrations")
          .select("router_id,tenant_id")
          .contains("device_macs", [ap])
          .limit(2);
        if (sites?.length !== 1)
          return new Response("This Wi-Fi is not set up for payments yet.", { status: 404 });
        const [site] = sites;

        try {
          if (await authorizeUnifiGuest(site.router_id, mac))
            return new Response("You're connected. You can close this page.");
        } catch (error) {
          console.error("UniFi reconnect failed", error);
        }
        const { data: tenant } = await unifiDb
          .from("tenants")
          .select("slug")
          .eq("id", site.tenant_id)
          .single();
        const params = new URLSearchParams({ router: site.router_id, mac, unifi: "1" });
        return new Response(null, {
          status: 302,
          headers: { location: `/p/${tenant?.slug}?${params}`, "cache-control": "no-store" },
        });
      },
    },
  },
});
