import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { SLOW_LIMITS_MS, WAN2_PORTS, toSlowLimit, toWan2Port } from "@/lib/wan-failover";

export function WanFailover({ routerId }: { routerId: string }) {
  const qc = useQueryClient();
  const [port, setPort] = useState("");
  const [slow, setSlow] = useState("");
  const saved = useQuery({
    queryKey: ["wan2", routerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("routers")
        .select("wan2_interface,wan_slow_ms")
        .eq("id", routerId)
        .single();
      if (error) throw error;
      return { port: data.wan2_interface ?? "", slow: String(data.wan_slow_ms ?? "") };
    },
  });
  useEffect(() => {
    setPort(saved.data?.port ?? "");
    setSlow(saved.data?.slow ?? "");
  }, [saved.data]);

  // Separate from the settings, so the controls still work if the status columns are missing.
  const status = useQuery({
    queryKey: ["wan-status", routerId],
    // Nothing to watch until a backup port has been saved.
    enabled: !!saved.data?.port,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("routers")
        .select("wan_active,wan_changed_at")
        .eq("id", routerId)
        .single();
      if (error) throw error;
      return data;
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase
        .from("routers")
        .update({ wan2_interface: toWan2Port(port), wan_slow_ms: toSlowLimit(slow) })
        .eq("id", routerId)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("You don't have permission to change this router.");
    },
    onSuccess: () => {
      toast.success("Saved. The router applies this within about 5 minutes.");
      void qc.invalidateQueries({ queryKey: ["wan2", routerId] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  // A failed background refresh keeps the last saved values, so only a first load can show this.
  if (saved.isError && !saved.data)
    return (
      <div role="alert" className="mt-3 rounded-md border p-3 text-xs">
        Could not load the backup internet settings: {saved.error.message}{" "}
        <button type="button" className="underline" onClick={() => void saved.refetch()}>
          Try again
        </button>
      </div>
    );

  return (
    <div className="mt-3 rounded-md border p-3 text-xs">
      {saved.data?.port && status.data?.wan_active && (
        <p
          role="status"
          className={`mb-2 font-medium ${status.data.wan_active === "backup" ? "text-warning" : "text-success"}`}
        >
          Now using the {status.data.wan_active === "backup" ? "backup" : "main"} internet
          {status.data.wan_changed_at &&
            ` since ${new Date(status.data.wan_changed_at).toLocaleString()}`}
        </p>
      )}
      <label className="flex flex-wrap items-center gap-2">
        Backup internet (WAN2) port
        <select
          value={port}
          disabled={saved.isPending}
          onChange={(event) => setPort(event.target.value)}
          className="h-8 rounded-md border border-input bg-background px-2"
        >
          <option value="">Off</option>
          {WAN2_PORTS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <span>Also switch when slow</span>
        <select
          aria-label="Also switch when the main link is slow"
          value={slow}
          disabled={saved.isPending || !port}
          onChange={(event) => setSlow(event.target.value)}
          className="h-8 rounded-md border border-input bg-background px-2"
        >
          <option value="">No, only when down</option>
          {SLOW_LIMITS_MS.map((ms) => (
            <option key={ms} value={ms}>
              Ping above {ms} ms or lost pings
            </option>
          ))}
        </select>
        <Button
          size="sm"
          disabled={
            saved.isPending ||
            save.isPending ||
            (port === saved.data?.port && slow === saved.data?.slow)
          }
          onClick={() => save.mutate()}
        >
          {save.isPending ? "Saving…" : "Save"}
        </Button>
      </label>
      <p className="mt-2 text-muted-foreground">
        ether1 stays the main link. The chosen port stops serving customers, so plug only the backup
        internet into it. Both links must give the router an address automatically (DHCP).
      </p>
    </div>
  );
}
