import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { WAN2_PORTS, toWan2Port } from "@/lib/wan-failover";

export function WanFailover({ routerId }: { routerId: string }) {
  const qc = useQueryClient();
  const [port, setPort] = useState("");
  const saved = useQuery({
    queryKey: ["wan2", routerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("routers")
        .select("wan2_interface")
        .eq("id", routerId)
        .single();
      if (error) throw error;
      return data.wan2_interface ?? "";
    },
  });
  useEffect(() => setPort(saved.data ?? ""), [saved.data]);

  const save = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase
        .from("routers")
        .update({ wan2_interface: toWan2Port(port) })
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

  if (saved.isError) return null;

  return (
    <div className="mt-3 rounded-md border p-3 text-xs">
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
        <Button
          size="sm"
          disabled={saved.isPending || save.isPending || port === saved.data}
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
