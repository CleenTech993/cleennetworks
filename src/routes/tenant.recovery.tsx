import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { CheckCircle2, Copy, MessageSquare, RefreshCw } from "lucide-react";
import { PageHeader, EmptyState } from "@/components/dashboard-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import {
  applyHotspotOutageRecovery,
  notifyRecoveredCustomers,
  previewHotspotOutageRecovery,
} from "@/lib/hotspot-recovery.functions";
import { formatDuration, recoveryMessage } from "@/lib/hotspot-recovery";

type RecoveryCandidate = Awaited<ReturnType<typeof previewHotspotOutageRecovery>>[number];

export const Route = createFileRoute("/tenant/recovery")({ component: HotspotRecoveryPage });

function toDateTimeLocal(value: string): string {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function formatWhen(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Step({
  number,
  title,
  hint,
  children,
}: {
  number: number;
  title: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border bg-card">
      <div className="flex items-start gap-3 border-b p-5">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
          {number}
        </span>
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">{hint}</p>
        </div>
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

function HotspotRecoveryPage() {
  const { tenantId } = useAuth();
  const queryClient = useQueryClient();
  const [routerId, setRouterId] = useState("");
  const [detectedOutageId, setDetectedOutageId] = useState("");
  const [outageStartedAt, setOutageStartedAt] = useState("");
  const [outageEndedAt, setOutageEndedAt] = useState("");
  const [manual, setManual] = useState(false);
  const [reason, setReason] = useState("Router outage");
  const [customTimes, setCustomTimes] = useState(false);
  const [restored, setRestored] = useState<{ batchId: string; count: number } | null>(null);
  const [candidates, setCandidates] = useState<RecoveryCandidate[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const routersQuery = useQuery({
    queryKey: ["hotspot-recovery-routers", tenantId],
    enabled: Boolean(tenantId),
    queryFn: async () => {
      const { data, error } = await supabase.from("routers").select("id,name").order("name");
      if (error) throw error;
      return data;
    },
  });

  const outagesQuery = useQuery({
    queryKey: ["hotspot-recovery-outages", routerId],
    enabled: Boolean(routerId),
    queryFn: async () => {
      const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from("router_uptime_events")
        .select("id,started_at,ended_at")
        .eq("router_id", routerId)
        .eq("kind", "down")
        .not("ended_at", "is", null)
        .gte("started_at", since)
        .order("started_at", { ascending: false })
        .limit(25);
      if (error) throw error;
      return data;
    },
  });

  function formData() {
    if (!tenantId) throw new Error("Your organization could not be determined.");
    if (!routerId || !outageStartedAt || !outageEndedAt)
      throw new Error("Choose a router and enter the outage start and end times.");
    if (reason.trim().length < 3) throw new Error("Enter a short reason for the recovery record.");
    const start = new Date(outageStartedAt);
    const end = new Date(outageEndedAt);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()))
      throw new Error("Enter valid outage times.");
    return {
      tenantId,
      routerId,
      outageStartedAt: start.toISOString(),
      outageEndedAt: end.toISOString(),
      mode: manual ? ("manual" as const) : ("tracked" as const),
      reason: reason.trim(),
    };
  }

  const preview = useMutation({
    mutationFn: () => previewHotspotOutageRecovery({ data: formData() }),
    onSuccess: (rows) => {
      setCandidates(rows);
      setSelectedIds(new Set(rows.map((row) => row.paymentId)));
      if (!rows.length) toast.info("No eligible paid hotspot sessions were found.");
    },
    onError: (error) => toast.error(error.message),
  });

  function clearPreview() {
    setRestored(null);
    setCandidates([]);
    setSelectedIds(new Set());
    preview.reset();
  }

  const apply = useMutation({
    mutationFn: () =>
      applyHotspotOutageRecovery({
        data: { ...formData(), paymentIds: [...selectedIds] },
      }),
    onSuccess: async (result) => {
      toast.success(`Access restored for ${result.recoveredCount} customer(s).`);
      setRestored({ batchId: result.batchId, count: result.recoveredCount });
      notify.reset();
      setCandidates([]);
      setSelectedIds(new Set());
      preview.reset();
      await queryClient.invalidateQueries({ queryKey: ["tenant-payments"] });
    },
    onError: (error) => toast.error(error.message),
  });

  const notify = useMutation({
    mutationFn: (batchId: string) => {
      if (!tenantId) throw new Error("Your organization could not be determined.");
      return notifyRecoveredCustomers({ data: { tenantId, batchId } });
    },
    onSuccess: (result) => {
      if (result.failed) toast.error(`${result.failed} SMS could not be sent. Try again.`);
      else toast.success(`${result.sent} SMS sent.`);
    },
    onError: (error) => toast.error(error.message),
  });

  const tenantQuery = useQuery({
    queryKey: ["hotspot-recovery-tenant", tenantId],
    enabled: Boolean(tenantId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tenants")
        .select("name")
        .eq("id", tenantId!)
        .single();
      if (error) throw error;
      return data;
    },
  });

  const restoreSeconds = candidates
    .filter((candidate) => selectedIds.has(candidate.paymentId))
    .reduce((total, candidate) => total + candidate.restoredSeconds, 0);
  // An example for copying to WhatsApp groups; the SMS states each customer's own time.
  const sampleMessage = recoveryMessage(tenantQuery.data?.name ?? "Your provider", 3600).replace(
    ": 1 hr left",
    "",
  );

  function toggleSelected(paymentId: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(paymentId)) next.delete(paymentId);
      else next.add(paymentId);
      return next;
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Outage recovery"
        description="Give paying hotspot customers back the time they lost when a router went down."
      />

      <Step number={1} title="Pick the outage" hint="Choose the router, then the time it was down.">
        <div className="max-w-sm space-y-2">
          <Label htmlFor="recovery-router">Router</Label>
          <select
            id="recovery-router"
            value={routerId}
            onChange={(event) => {
              setRouterId(event.target.value);
              setDetectedOutageId("");
              setOutageStartedAt("");
              setOutageEndedAt("");
              clearPreview();
            }}
            className="h-10 w-full rounded-md border bg-background px-3 text-sm"
            disabled={routersQuery.isLoading}
          >
            <option value="">Select a router</option>
            {(routersQuery.data ?? []).map((router) => (
              <option key={router.id} value={router.id}>
                {router.name}
              </option>
            ))}
          </select>
          {routersQuery.isError && (
            <p className="text-sm text-destructive">Could not load routers. Reload the page.</p>
          )}
        </div>

        {routerId && (
          <div className="mt-5 space-y-2">
            {outagesQuery.isLoading && (
              <p className="text-sm text-muted-foreground">Looking for outages…</p>
            )}
            {outagesQuery.isError && (
              <p className="text-sm text-destructive">Could not load outages. Reload the page.</p>
            )}
            {outagesQuery.isSuccess && outagesQuery.data.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No outage was recorded for this router in the past 30 days. Enter the times yourself
                below.
              </p>
            )}
            <div className="grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2">
              {(outagesQuery.data ?? []).map((outage) =>
                outage.ended_at ? (
                  <button
                    key={outage.id}
                    type="button"
                    aria-pressed={detectedOutageId === outage.id}
                    onClick={() => {
                      setDetectedOutageId(outage.id);
                      setCustomTimes(false);
                      setOutageStartedAt(toDateTimeLocal(outage.started_at));
                      setOutageEndedAt(toDateTimeLocal(outage.ended_at!));
                      clearPreview();
                    }}
                    className="rounded-lg border p-3 text-left hover:bg-muted/50 aria-pressed:border-primary aria-pressed:bg-primary/5"
                  >
                    <span className="block text-sm font-semibold">
                      Down for{" "}
                      {formatDuration(
                        (Date.parse(outage.ended_at) - Date.parse(outage.started_at)) / 1000,
                      )}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {formatWhen(outage.started_at)} to {formatWhen(outage.ended_at)}
                    </span>
                  </button>
                ) : null,
              )}
            </div>
            <Button
              type="button"
              variant="link"
              className="h-auto p-0"
              aria-expanded={customTimes}
              onClick={() => setCustomTimes((open) => !open)}
            >
              {customTimes ? "Hide manual times" : "Enter the times yourself"}
            </Button>
          </div>
        )}

        {customTimes && (
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="recovery-start">Internet went off</Label>
              <Input
                id="recovery-start"
                type="datetime-local"
                value={outageStartedAt}
                onChange={(event) => {
                  setDetectedOutageId("");
                  setOutageStartedAt(event.target.value);
                  clearPreview();
                }}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="recovery-end">Internet came back</Label>
              <Input
                id="recovery-end"
                type="datetime-local"
                value={outageEndedAt}
                onChange={(event) => {
                  setDetectedOutageId("");
                  setOutageEndedAt(event.target.value);
                  clearPreview();
                }}
              />
            </div>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 sm:col-span-2">
              <input
                type="checkbox"
                className="mt-1"
                checked={manual}
                onChange={(event) => {
                  setManual(event.target.checked);
                  clearPreview();
                }}
              />
              <span>
                <span className="block text-sm font-medium">
                  Include customers we have no usage record for
                </span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  For older outages. Their time is an estimate, so check the list before restoring.
                </span>
              </span>
            </label>
          </div>
        )}

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="max-w-sm flex-1 space-y-2">
            <Label htmlFor="recovery-reason">What happened</Label>
            <Input
              id="recovery-reason"
              value={reason}
              maxLength={500}
              onChange={(event) => setReason(event.target.value)}
            />
          </div>
          <Button
            disabled={
              !routerId ||
              !outageStartedAt ||
              !outageEndedAt ||
              preview.isPending ||
              apply.isPending
            }
            onClick={() => {
              setRestored(null);
              preview.mutate();
            }}
          >
            <RefreshCw
              className={`mr-2 h-4 w-4 ${preview.isPending ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Find affected customers
          </Button>
        </div>
      </Step>

      {candidates.length > 0 && (
        <Step
          number={2}
          title="Check the list and restore"
          hint="Untick anyone you don't want to credit. Time is counted from when you press Restore."
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium">
              {selectedIds.size} of {candidates.length} selected, {formatDuration(restoreSeconds)}{" "}
              in total
            </p>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                setSelectedIds(
                  selectedIds.size === candidates.length
                    ? new Set()
                    : new Set(candidates.map((candidate) => candidate.paymentId)),
                )
              }
            >
              {selectedIds.size === candidates.length ? "Untick all" : "Tick all"}
            </Button>
          </div>
          <ul className="mt-3 divide-y rounded-lg border">
            {candidates.map((candidate) => (
              <li key={candidate.paymentId}>
                <label className="flex cursor-pointer items-center gap-3 p-3 hover:bg-muted/40">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(candidate.paymentId)}
                    onChange={() => toggleSelected(candidate.paymentId)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">
                      {candidate.phone}
                      {candidate.estimated && (
                        <Badge variant="outline" className="ml-2">
                          Estimate
                        </Badge>
                      )}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {candidate.packageName}, code ending {candidate.receiptSuffix},{" "}
                      {candidate.estimated
                        ? "usage not recorded"
                        : candidate.connectedSeconds
                          ? `used ${formatDuration(candidate.connectedSeconds)}`
                          : "not used yet"}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-semibold tabular-nums">
                      {formatDuration(candidate.restoredSeconds)}
                    </span>
                    <span className="block text-xs text-muted-foreground">to restore</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <Button
            className="mt-4 w-full sm:w-auto"
            disabled={!selectedIds.size || apply.isPending}
            onClick={() => apply.mutate()}
          >
            <CheckCircle2 className="mr-2 h-4 w-4" aria-hidden="true" />
            {apply.isPending ? "Restoring…" : `Restore ${selectedIds.size} selected`}
          </Button>
        </Step>
      )}

      {restored && (
        <Step
          number={3}
          title={`${restored.count} customer(s) restored. Now tell them.`}
          hint="Each SMS states that customer's remaining time. SMS charges apply."
        >
          <p className="rounded-lg bg-muted/50 p-3 text-sm">{sampleMessage}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              disabled={notify.isPending || notify.data?.remaining === 0}
              onClick={() => notify.mutate(restored.batchId)}
            >
              <MessageSquare className="mr-2 h-4 w-4" aria-hidden="true" />
              {notify.isPending
                ? "Sending…"
                : notify.data?.remaining
                  ? `Send the other ${notify.data.remaining}`
                  : notify.data
                    ? "SMS sent"
                    : "Send SMS to these customers"}
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                void navigator.clipboard.writeText(sampleMessage).then(
                  () => toast.success("Message copied"),
                  () => toast.error("Could not copy. Select the text and copy it."),
                )
              }
            >
              <Copy className="mr-2 h-4 w-4" aria-hidden="true" />
              Copy message for WhatsApp
            </Button>
          </div>
        </Step>
      )}

      {preview.isSuccess && !candidates.length && !restored && (
        <EmptyState
          title="Nobody to restore for this outage"
          description="A customer qualifies if they were using this router when it went off, or bought time on it and hadn't used it, and at least half their package was left. Customers already credited for this outage are left out."
        />
      )}
    </div>
  );
}
