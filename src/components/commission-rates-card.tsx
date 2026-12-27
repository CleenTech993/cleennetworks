import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getCommissionRates, saveCommissionRates } from "@/lib/commission-rates.functions";

export function CommissionRatesCard() {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<{ hotspot?: string; pppoe?: string }>({});
  const { data, error } = useQuery({
    queryKey: ["commission-rates"],
    queryFn: () => getCommissionRates(),
  });
  const hotspot = draft.hotspot ?? String(data?.hotspot ?? "");
  const pppoe = draft.pppoe ?? String(data?.pppoe ?? "");
  const save = useMutation({
    mutationFn: () =>
      saveCommissionRates({ data: { hotspot: Number(hotspot), pppoe: Number(pppoe) } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["commission-rates"] });
      setDraft({});
      toast.success("Commission rates saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <section className="mb-5 max-w-2xl rounded-xl border bg-card p-5">
      <h2 className="font-semibold">Commission rates</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Applied to successful customer payments when an invoice is created. Invoices already issued
        do not change.
      </p>
      <div className="mt-4 grid max-w-sm grid-cols-2 gap-4">
        {(
          [
            ["hotspot", "Hotspot / voucher (%)", hotspot],
            ["pppoe", "PPPoE (%)", pppoe],
          ] as const
        ).map(([key, label, value]) => (
          <div key={key}>
            <Label htmlFor={`rate-${key}`}>{label}</Label>
            <Input
              id={`rate-${key}`}
              type="number"
              min={0}
              max={100}
              step={0.01}
              value={value}
              onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
              className="mt-1"
            />
          </div>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          Could not load the rates. Check that the database update has been run.
        </p>
      )}
      <Button
        className="mt-4"
        onClick={() => save.mutate()}
        disabled={save.isPending || !data || !hotspot.trim() || !pppoe.trim()}
      >
        {save.isPending ? "Saving…" : "Save rates"}
      </Button>
    </section>
  );
}
