import { createContext, useContext } from "react";
import { useQuery } from "@tanstack/react-query";

/** The router of the site the customer is at, when known. */
export const PortalSite = createContext<string | null>(null);

export function TvPicker({
  slug,
  selected,
  onPick,
}: {
  slug: string;
  selected: string;
  onPick: (mac: string, name: string) => void;
}) {
  const routerId = useContext(PortalSite);
  const { data, isFetching, refetch } = useQuery({
    queryKey: ["portal-tvs", slug, routerId],
    enabled: !!routerId,
    refetchInterval: 20_000,
    queryFn: async (): Promise<{ mac: string; name: string }[]> => {
      const res = await fetch(`/api/public/portal/${slug}/tvs?routerId=${routerId}`);
      if (!res.ok) throw new Error("Could not look for TVs.");
      return (await res.json()).tvs;
    },
  });
  if (!routerId) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">TVs found on this Wi-Fi</p>
        <button type="button" className="text-sm underline" onClick={() => refetch()}>
          {isFetching ? "Searching…" : "Search again"}
        </button>
      </div>
      {data?.length ? (
        data.map((tv) => (
          <button
            key={tv.mac}
            type="button"
            aria-pressed={selected === tv.mac}
            onClick={() => onPick(tv.mac, tv.name)}
            className={`pt-surface flex w-full items-center justify-between gap-2 rounded-xl border bg-card px-4 py-3 text-left text-sm ${selected === tv.mac ? "border-primary ring-2 ring-primary" : ""}`}
          >
            <span className="min-w-0 truncate font-medium">{tv.name}</span>
            <span className="shrink-0 font-mono text-xs text-muted-foreground">
              {tv.mac.slice(-8)}
            </span>
          </button>
        ))
      ) : (
        <p className="text-sm text-muted-foreground">
          No TV found yet. Connect it to this Wi-Fi and wait about a minute, or enter its address
          below.
        </p>
      )}
    </div>
  );
}
