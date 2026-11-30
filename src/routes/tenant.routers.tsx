import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Plus,
  Copy,
  Router as RouterIcon,
  Trash2,
  Globe,
  Wifi,
  Cpu,
  HardDrive,
  Thermometer,
  Activity,
  Check,
  GitBranch,
  Users,
  Pencil,
  Sparkles,
} from "lucide-react";
import { PageHeader, EmptyState } from "@/components/dashboard-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useAuth } from "@/hooks/use-auth";
import { fmtUptime, healthScore, healthTone, isRouterLive } from "@/lib/router-health";
import { buildOmadaPortalUrl, type DeviceVendor } from "@/lib/device-management";
import { type ChainNodeRole, type ChainVendor, wouldCreateChainCycle } from "@/lib/router-chain";
import { normalizeMac } from "@/lib/tv";
import { appOrigin } from "@/lib/app-origin";
import { mikrotikProvisionCommand } from "@/lib/router-provisioning";
import { logAudit } from "@/lib/audit";
import {
  getOmadaIntegrationStatus,
  saveOmadaIntegration,
  testOmadaIntegration,
} from "@/lib/omada-integration.functions";
import { useTenantLabels } from "@/hooks/use-tenant-customization";
import { formatTenantDate } from "@/lib/tenant-customization";

const NONE = "__none__";
type RouterRow = Tables<"routers">;

function isIpv4Address(value: string): boolean {
  const octets = value.split(".");
  return (
    octets.length === 4 && octets.every((octet) => /^\d{1,3}$/.test(octet) && Number(octet) <= 255)
  );
}

export const Route = createFileRoute("/tenant/routers")({ component: RoutersPage });

function RoutersPage() {
  const { labels } = useTenantLabels();
  const qc = useQueryClient();
  const { tenantId } = useAuth();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [vendor, setVendor] = useState<ChainVendor>("mikrotik");
  const [nodeRole, setNodeRole] = useState<ChainNodeRole>("router");
  const [parentRouterId, setParentRouterId] = useState<string>(NONE);
  const [uplinkInterface, setUplinkInterface] = useState("");
  const [macAddress, setMacAddress] = useState("");
  const [managementIp, setManagementIp] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "router" | "access_point" | "offline">(
    "all",
  );
  const [editing, setEditing] = useState<RouterRow | null>(null);
  const [showOmadaPortal, setShowOmadaPortal] = useState<Record<string, boolean>>({});
  const [showOmadaController, setShowOmadaController] = useState<Record<string, boolean>>({});

  const { data: tenant } = useQuery({
    queryKey: ["tenant-portal-slug", tenantId],
    enabled: !!tenantId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tenants")
        .select("slug")
        .eq("id", tenantId!)
        .single();
      if (error) throw error;
      return data;
    },
  });

  const { data: routers, isLoading } = useQuery({
    queryKey: ["routers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("routers")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    refetchInterval: 2_000,
  });

  // Live updates: the heartbeat endpoint updates the router row every 2s, so refetch the moment it
  // changes instead of waiting for the next poll.
  useEffect(() => {
    if (!tenantId) return;
    const ch = supabase
      .channel(`routers-${tenantId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "routers", filter: `tenant_id=eq.${tenantId}` },
        () => void qc.invalidateQueries({ queryKey: ["routers"] }),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [tenantId, qc]);

  // "Online" is time-based (last check-in within 3 min), so re-evaluate it as time passes even when no new data arrives.
  const [, setTick] = useState(0);
  useEffect(() => {
    const i = setInterval(() => setTick((t) => t + 1), 2_000);
    return () => clearInterval(i);
  }, []);

  const addRouter = useMutation({
    mutationFn: async () => {
      if (!tenantId) throw new Error("No tenant");
      const trimmedMac = macAddress.trim();
      const normalizedMac = trimmedMac ? normalizeMac(trimmedMac) : null;
      if (trimmedMac && !normalizedMac) {
        throw new Error("MAC address must look like AA:BB:CC:DD:EE:FF");
      }
      const trimmedManagementIp = managementIp.trim();
      if (trimmedManagementIp && !isIpv4Address(trimmedManagementIp)) {
        throw new Error("Management IP must be a valid IPv4 address");
      }
      const { data, error } = await supabase
        .from("routers")
        .insert({
          tenant_id: tenantId,
          name: name.trim(),
          vendor,
          node_role: nodeRole,
          parent_router_id: parentRouterId === NONE ? null : parentRouterId,
          uplink_interface: uplinkInterface.trim() || null,
          mac_address: normalizedMac,
          lan_ip: trimmedManagementIp || null,
          management_method:
            vendor !== "mikrotik" && parentRouterId !== NONE && normalizedMac
              ? "chain_neighbor"
              : null,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      toast.success(
        data.vendor === "mikrotik"
          ? "Device added — copy the provisioning command below or connect it on the chain"
          : "Device added — check its management status or chain link",
      );
      qc.invalidateQueries({ queryKey: ["routers"] });
      setOpen(false);
      setName("");
      setVendor("mikrotik");
      setNodeRole("router");
      setParentRouterId(NONE);
      setUplinkInterface("");
      setMacAddress("");
      setManagementIp("");
      void logAudit({
        action: "create",
        resource: "router",
        resourceId: data?.id,
        details: {
          name,
          vendor,
          nodeRole,
          parentRouterId: parentRouterId === NONE ? null : parentRouterId,
        },
        tenantId,
      });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const [showCmd, setShowCmd] = useState<Record<string, boolean>>({});
  const delRouter = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("routers").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, id) => {
      toast.success("Router deleted");
      qc.invalidateQueries({ queryKey: ["routers"] });
      void logAudit({
        action: "delete",
        resource: "router",
        resourceId: id,
        tenantId,
      });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const rotate = useMutation({
    mutationFn: async ({ id, revoke }: { id: string; revoke: boolean }) => {
      const { error } = await supabase.rpc("rotate_router_token", {
        p_router_id: id,
        p_revoke_device: revoke,
      });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      toast.success(
        v.revoke
          ? "Access revoked. Run the new command on the router to reconnect it."
          : "New command ready",
      );
      setShowCmd((s) => ({ ...s, [v.id]: true }));
      qc.invalidateQueries({ queryKey: ["routers"] });
      void logAudit({
        action: "rotate_token",
        resource: "router",
        resourceId: v.id,
        details: { revoke: v.revoke },
        tenantId,
      });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function provisionCommand(token: string) {
    const base = typeof window !== "undefined" ? appOrigin(window.location.origin) : "";
    return mikrotikProvisionCommand(base, token);
  }

  function omadaPortalUrl(routerId: string) {
    if (typeof window === "undefined" || !tenant?.slug) return null;
    return buildOmadaPortalUrl({
      origin: appOrigin(window.location.origin),
      tenantSlug: tenant.slug,
      routerId,
    });
  }

  async function copyPortalUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Captive portal URL copied");
    } catch (error) {
      console.error("Could not copy Omada portal URL", error);
      toast.error("Could not copy the URL. Select and copy it manually.");
    }
  }

  function vendorLabel(value: string) {
    if (value === "ruijie_reyee") return "Ruijie / Reyee";
    if (value === "tp_link_omada") return "TP-Link";
    if (value === "mikrotik") return "MikroTik";
    if (value === "ubiquiti") return "Ubiquiti";
    if (value === "generic") return "Tenda / Generic";
    return value;
  }

  const routerById = useMemo(() => new Map((routers ?? []).map((r) => [r.id, r])), [routers]);
  const childCountById = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of routers ?? []) {
      if (r.parent_router_id) {
        counts.set(r.parent_router_id, (counts.get(r.parent_router_id) ?? 0) + 1);
      }
    }
    return counts;
  }, [routers]);

  const filteredRouters = useMemo(() => {
    return (routers ?? []).filter((r) => {
      if (roleFilter === "router") return (r.node_role ?? "router") === "router";
      if (roleFilter === "access_point") return r.node_role === "access_point";
      if (roleFilter === "offline") return r.status !== "pending" && !isRouterLive(r);
      return true;
    });
  }, [routers, roleFilter]);

  function managementLabel(router: {
    management_status: string;
    last_heartbeat_at: string | null;
    last_seen_at: string | null;
  }) {
    if (router.management_status === "online" && !isRouterLive(router)) return "offline";
    return router.management_status.replaceAll("_", " ");
  }

  return (
    <div>
      <PageHeader
        title={labels.routers}
        description="Multi-vendor network devices, management status and real-time health."
        action={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4" /> Add router
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add network device</DialogTitle>
                <DialogDescription>
                  Add a router or access point manually, or let a MikroTik discover it on the chain.
                  For devices not visible in neighbor discovery, enter their MAC address, upstream
                  port, and management IP so the MikroTik can monitor them.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div>
                  <Label htmlFor="rname">Name</Label>
                  <Input
                    id="rname"
                    placeholder="Site A — Tower 1"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Device role</Label>
                    <Select
                      value={nodeRole}
                      onValueChange={(value: ChainNodeRole) => setNodeRole(value)}
                    >
                      <SelectTrigger aria-label="Device role">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="router">Router</SelectItem>
                        <SelectItem value="access_point">Access Point (AP)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Vendor</Label>
                    <Select value={vendor} onValueChange={(value: ChainVendor) => setVendor(value)}>
                      <SelectTrigger aria-label="Device vendor">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="mikrotik">MikroTik RouterOS</SelectItem>
                        <SelectItem value="tp_link_omada">TP-Link (Omada or standalone)</SelectItem>
                        <SelectItem value="ruijie_reyee">Ruijie / Reyee</SelectItem>
                        <SelectItem value="ubiquiti">Ubiquiti / UniFi</SelectItem>
                        <SelectItem value="generic">Tenda / other vendor</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Upstream parent (chain)</Label>
                    <Select value={parentRouterId} onValueChange={setParentRouterId}>
                      <SelectTrigger aria-label="Upstream parent router">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>None (Root gateway)</SelectItem>
                        {(routers ?? []).map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="ruplink">Uplink port (optional)</Label>
                    <Input
                      id="ruplink"
                      placeholder="ether2"
                      value={uplinkInterface}
                      onChange={(e) => setUplinkInterface(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="rmac">MAC address</Label>
                  <Input
                    id="rmac"
                    placeholder="AA:BB:CC:DD:EE:FF"
                    value={macAddress}
                    onChange={(e) => setMacAddress(e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
                <div>
                  <Label htmlFor="rip">Management IP (optional)</Label>
                  <Input
                    id="rip"
                    placeholder="192.168.1.2"
                    value={managementIp}
                    onChange={(e) => setManagementIp(e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Online status is checked from the upstream MikroTik. Approximate client counts are
                  visible only when the device is in AP/bridge mode; clients behind router/NAT mode
                  are hidden from the MikroTik.
                </p>
              </div>
              <DialogFooter>
                <Button
                  onClick={() => addRouter.mutate()}
                  disabled={!name.trim() || addRouter.isPending}
                >
                  {addRouter.isPending ? "Creating…" : "Create device"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading routers…</p>
      ) : !routers?.length ? (
        <EmptyState
          title="No routers yet"
          description="Add a root MikroTik router and run its setup command. Downstream routers and access points connected on its chain are detected by MAC and added automatically."
        />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Filter devices"
            >
              {(
                [
                  { id: "all", label: `All (${routers.length})` },
                  {
                    id: "router",
                    label: `Routers (${routers.filter((r) => (r.node_role ?? "router") === "router").length})`,
                  },
                  {
                    id: "access_point",
                    label: `Access Points (${routers.filter((r) => r.node_role === "access_point").length})`,
                  },
                  {
                    id: "offline",
                    label: `Offline (${routers.filter((r) => r.status !== "pending" && !isRouterLive(r)).length})`,
                  },
                ] as const
              ).map((tab) => (
                <Button
                  key={tab.id}
                  size="sm"
                  variant={roleFilter === tab.id ? "default" : "outline"}
                  className="h-9 rounded-lg px-3 text-xs"
                  onClick={() => setRoleFilter(tab.id)}
                >
                  {tab.label}
                </Button>
              ))}
            </div>
            <Link
              to="/tenant/noc"
              className="inline-flex items-center gap-2 self-start rounded-lg px-2 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/5 sm:self-auto"
            >
              <GitBranch className="h-4 w-4" /> View network topology
            </Link>
          </div>

          <div className="space-y-4">
            {filteredRouters.map((r) => {
              const live = isRouterLive(r);
              const score = healthScore(r);
              const tone = healthTone(score);
              const primaryIp = r.wan_ip ?? r.public_ip ?? null;
              const parent = r.parent_router_id ? routerById.get(r.parent_router_id) : undefined;
              const childCount = childCountById.get(r.id) ?? 0;
              const clientCount = r.connected_clients_count ?? 0;
              const isAp = r.node_role === "access_point";
              const ramPct =
                r.total_memory_mb && r.free_memory_mb != null
                  ? Math.round(((r.total_memory_mb - r.free_memory_mb) / r.total_memory_mb) * 100)
                  : (r.ram_usage ?? null);

              return (
                <div
                  key={r.id}
                  className="group rounded-2xl border border-border/70 bg-card p-4 shadow-sm transition-all hover:border-primary/25 hover:shadow-md sm:p-5"
                >
                  {/* Header row: Status, Identity & Quick Actions */}
                  <div className="flex flex-col gap-4 border-b border-border/50 pb-4 xl:flex-row xl:items-center xl:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <div
                        className={`relative mt-0.5 grid h-11 w-11 shrink-0 place-items-center rounded-xl border ${
                          live
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                            : "bg-muted text-muted-foreground border-border/50"
                        }`}
                      >
                        {isAp ? <Wifi className="h-5 w-5" /> : <RouterIcon className="h-5 w-5" />}
                        <span
                          className={`absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-card ${
                            live ? "bg-emerald-500 animate-pulse" : "bg-zinc-400"
                          }`}
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to="/tenant/routers/$id"
                            params={{ id: r.id }}
                            className="max-w-full truncate text-base font-semibold tracking-tight transition-colors hover:text-primary sm:text-lg"
                          >
                            {r.name}
                          </Link>
                          <Badge
                            variant={live ? "default" : "secondary"}
                            className={
                              live
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                                : ""
                            }
                          >
                            {r.status === "pending" ? "pending setup" : live ? "online" : "offline"}
                          </Badge>
                          <Badge variant="outline" className="text-[11px]">
                            {isAp ? "Access Point" : "Router"}
                          </Badge>
                          {r.auto_discovered && (
                            <Badge
                              variant="outline"
                              className="gap-1 border-sky-500/30 text-[11px] text-sky-600 dark:text-sky-400"
                            >
                              <Sparkles className="h-2.5 w-2.5" /> Auto-detected
                            </Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <p className="min-w-0 text-sm text-muted-foreground">
                            {vendorLabel(r.vendor)} ·{" "}
                            {r.device_family ?? r.board_name ?? r.model ?? "Model pending"}
                            {r.firmware_version && ` · ${r.firmware_version}`}
                            {r.architecture && ` · ${r.architecture}`}
                          </p>
                          {parent && (
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                              <GitBranch className="h-3 w-3 text-primary" />
                              Chained to{" "}
                              <strong className="font-medium text-foreground">{parent.name}</strong>
                              {r.uplink_interface ? ` (${r.uplink_interface})` : ""}
                            </span>
                          )}
                          {!parent && childCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                              <GitBranch className="h-3 w-3 text-primary" />
                              Root · {childCount} chained
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant="outline"
                            className="gap-1 font-mono text-[11px]"
                            title={
                              r.management_method === "chain_neighbor"
                                ? "Approximate client MACs visible on the upstream bridge; clients behind NAT are not visible."
                                : `Hotspot: ${r.hotspot_clients_count ?? 0} · PPPoE: ${r.pppoe_clients_count ?? 0} · Wireless: ${r.wireless_clients_count ?? 0}`
                            }
                          >
                            <Users className="h-3 w-3 text-primary" />
                            {r.management_method === "chain_neighbor" ? "≈ " : ""}
                            {clientCount} {clientCount === 1 ? "client" : "clients"}
                          </Badge>
                          {live && r.management_method !== "chain_neighbor" && (
                            <Badge
                              variant={
                                tone === "good"
                                  ? "success"
                                  : tone === "warn"
                                    ? "warning"
                                    : "destructive"
                              }
                            >
                              Health {score}%
                            </Badge>
                          )}
                          <Badge variant="outline" className="capitalize text-[11px]">
                            {managementLabel(r)}
                          </Badge>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 xl:max-w-[44%] xl:justify-end">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-9 gap-1.5 rounded-lg text-xs"
                        onClick={() => setEditing(r)}
                      >
                        <Pencil className="h-3.5 w-3.5" /> Edit topology
                      </Button>
                      <Button asChild size="sm" className="h-9 gap-1.5 rounded-lg text-xs">
                        <Link to="/tenant/routers/$id" params={{ id: r.id }}>
                          <Activity className="h-3.5 w-3.5" /> View details
                        </Link>
                      </Button>
                      {r.vendor === "mikrotik" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9 rounded-lg text-xs"
                          onClick={() => setShowCmd((s) => ({ ...s, [r.id]: !s[r.id] }))}
                        >
                          {showCmd[r.id] ? "Hide setup" : "Setup"}
                        </Button>
                      ) : r.vendor === "tp_link_omada" ? (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-9 rounded-lg text-xs"
                            onClick={() =>
                              setShowOmadaPortal((current) => ({
                                ...current,
                                [r.id]: !current[r.id],
                              }))
                            }
                          >
                            Portal URL
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-9 rounded-lg text-xs"
                            onClick={() =>
                              setShowOmadaController((current) => ({
                                ...current,
                                [r.id]: !current[r.id],
                              }))
                            }
                          >
                            Controller API
                          </Button>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          No supported setup adapter
                        </span>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-9 w-9 rounded-lg p-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        aria-label="Delete router"
                        onClick={() => {
                          if (confirm(`Delete router "${r.name}"? Its history will be removed.`))
                            delRouter.mutate(r.id);
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {r.vendor === "tp_link_omada" && showOmadaPortal[r.id] && (
                    <div className="mb-3 space-y-3 rounded-lg border bg-muted/30 p-4">
                      <div>
                        <h3 className="text-sm font-semibold">Omada captive portal setup</h3>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Copy this tenant and site-specific URL into the Omada guest network’s
                          external portal setting. Do not enter or share the AP admin password here.
                        </p>
                      </div>
                      {omadaPortalUrl(r.id) ? (
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <Input
                            aria-label="Omada captive portal URL"
                            readOnly
                            value={omadaPortalUrl(r.id) ?? ""}
                            className="font-mono text-xs"
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              const url = omadaPortalUrl(r.id);
                              if (url) void copyPortalUrl(url);
                            }}
                          >
                            <Copy className="h-4 w-4" /> Copy URL
                          </Button>
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          The portal URL is not available until the tenant portal is loaded.
                        </p>
                      )}
                      <ol className="list-decimal space-y-1 pl-5 text-xs text-muted-foreground">
                        <li>In Omada, configure the guest SSID and enable its captive portal.</li>
                        <li>
                          Choose the external portal/server option and paste the URL above as its
                          portal address.
                        </li>
                        <li>
                          Save the Omada settings and test with a device that is not already
                          authorized.
                        </li>
                      </ol>
                      <p className="rounded-md border border-amber-500/30 bg-amber-500/5 p-3 text-xs">
                        <strong>Important:</strong> this URL opens the billing portal, but automatic
                        Omada authorization after payment or voucher redemption is not yet enabled.
                        Configure and test the Controller API separately below.
                      </p>
                    </div>
                  )}
                  {r.vendor === "tp_link_omada" && showOmadaController[r.id] && (
                    <OmadaControllerSetup routerId={r.id} />
                  )}

                  {/* Professional Network & IP Address Ribbon */}
                  <div className="my-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                    {/* WAN IP Card */}
                    <div className="flex min-h-16 items-center justify-between rounded-xl border border-border/60 bg-muted/30 px-3.5 py-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <Globe className="h-4 w-4 text-primary shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider">
                            WAN IP
                          </p>
                          <p className="truncate font-mono text-sm font-medium text-foreground">
                            {primaryIp ?? "Pending IP"}
                          </p>
                        </div>
                      </div>
                      {primaryIp && (
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(primaryIp);
                            toast.success("WAN IP copied");
                          }}
                          className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted transition-colors"
                          title="Copy WAN IP"
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                      )}
                    </div>

                    {/* LAN Gateway IP Card */}
                    <div className="flex min-h-16 items-center justify-between rounded-xl border border-border/60 bg-muted/30 px-3.5 py-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <Wifi className="h-4 w-4 text-emerald-500 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider">
                            LAN Gateway
                          </p>
                          <p className="truncate font-mono text-sm font-medium text-foreground">
                            {r.lan_ip ?? "10.5.50.1"}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(r.lan_ip ?? "10.5.50.1");
                          toast.success("LAN Gateway IP copied");
                        }}
                        className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted transition-colors"
                        title="Copy LAN IP"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                    </div>

                    {/* CPU Load Metric */}
                    <div className="flex min-h-16 items-center gap-2 rounded-xl border border-border/60 bg-muted/30 px-3.5 py-3">
                      <Cpu className="h-4 w-4 text-amber-500 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <p className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider">
                            CPU Load
                          </p>
                          <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                            {r.cpu_load ?? r.cpu_usage ?? "—"}%
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className={`h-full rounded-full transition-all ${
                              (r.cpu_load ?? r.cpu_usage ?? 0) > 80
                                ? "bg-rose-500"
                                : (r.cpu_load ?? r.cpu_usage ?? 0) > 50
                                  ? "bg-amber-500"
                                  : "bg-emerald-500"
                            }`}
                            style={{ width: `${Math.min(100, r.cpu_load ?? r.cpu_usage ?? 0)}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* RAM Usage Metric */}
                    <div className="flex min-h-16 items-center gap-2 rounded-xl border border-border/60 bg-muted/30 px-3.5 py-3">
                      <HardDrive className="h-4 w-4 text-sky-500 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <p className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider">
                            RAM Usage
                          </p>
                          <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                            {ramPct != null ? `${ramPct}%` : "—"}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className={`h-full rounded-full transition-all ${
                              (ramPct ?? 0) > 85
                                ? "bg-rose-500"
                                : (ramPct ?? 0) > 70
                                  ? "bg-amber-500"
                                  : "bg-sky-500"
                            }`}
                            style={{ width: `${Math.min(100, ramPct ?? 0)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Bottom telemetry strip */}
                  <div className="flex flex-col gap-3 border-t border-border/50 pt-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <span>
                        Uptime:{" "}
                        <strong className="text-foreground font-mono">
                          {fmtUptime(r.uptime_seconds)}
                        </strong>
                      </span>
                      {r.temperature != null && (
                        <span className="flex items-center gap-1">
                          <Thermometer className="h-3 w-3 text-rose-500" />
                          {r.temperature}°C
                        </span>
                      )}
                      {r.mac_address && (
                        <span className="hidden md:inline font-mono">MAC: {r.mac_address}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      Last heartbeat:{" "}
                      <span className="text-foreground font-medium">
                        {(r.last_heartbeat_at ?? r.last_seen_at)
                          ? `${Math.max(
                              0,
                              Math.round(
                                (Date.now() -
                                  new Date((r.last_heartbeat_at ?? r.last_seen_at)!).getTime()) /
                                  1000,
                              ),
                            )}s ago`
                          : "never"}
                      </span>
                    </div>
                  </div>

                  {/* Provisioning command drawer */}
                  {r.vendor === "mikrotik" &&
                    r.provision_token &&
                    (r.status === "pending" || showCmd[r.id]) &&
                    (() => {
                      const expired =
                        !!r.provision_token_expires_at &&
                        new Date(r.provision_token_expires_at).getTime() <= Date.now();
                      return (
                        <div className="mt-3 rounded-md bg-muted p-3 font-mono text-xs">
                          {expired ? (
                            <p className="font-sans text-xs text-muted-foreground">
                              This provisioning command has expired. Generate a new one to set the
                              router up again.
                            </p>
                          ) : (
                            <div className="flex items-start justify-between gap-3">
                              <code className="break-all">
                                {provisionCommand(r.provision_token)}
                              </code>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  navigator.clipboard.writeText(
                                    provisionCommand(r.provision_token!),
                                  );
                                  toast.success("Copied");
                                }}
                              >
                                <Copy className="h-3 w-3" />
                              </Button>
                            </div>
                          )}
                          <p className="mt-2 font-sans text-[10px] text-muted-foreground">
                            {expired
                              ? "Commands are valid for 24 hours. A router that is already set up keeps working."
                              : `Paste this into the MikroTik terminal. The router will auto-configure and report back. Valid until ${r.provision_token_expires_at ? formatTenantDate(r.provision_token_expires_at) : "revoked"}.`}
                          </p>
                          {r.legacy_token_auth && (
                            <p className="mt-1 font-sans text-[10px] text-amber-600">
                              This router still uses an old-style key. Run a new command on it to
                              upgrade.
                            </p>
                          )}
                          <div className="mt-2 flex gap-2 font-sans">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={rotate.isPending}
                              onClick={() => rotate.mutate({ id: r.id, revoke: false })}
                            >
                              New command
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={rotate.isPending}
                              onClick={() => {
                                if (
                                  confirm(
                                    `Revoke access for "${r.name}"? It will stop reporting until you run the new command on it.`,
                                  )
                                ) {
                                  rotate.mutate({ id: r.id, revoke: true });
                                }
                              }}
                            >
                              Revoke access
                            </Button>
                          </div>
                        </div>
                      );
                    })()}
                </div>
              );
            })}
          </div>
          {editing && (
            <EditRouterChainDialog
              router={editing}
              allRouters={routers ?? []}
              onClose={() => setEditing(null)}
              onSaved={() => {
                setEditing(null);
                void qc.invalidateQueries({ queryKey: ["routers"] });
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}

function EditRouterChainDialog({
  router,
  allRouters,
  onClose,
  onSaved,
}: {
  router: RouterRow;
  allRouters: RouterRow[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(router.name);
  const [nodeRole, setNodeRole] = useState<ChainNodeRole>(
    router.node_role === "access_point" ? "access_point" : "router",
  );
  const [parentId, setParentId] = useState<string>(router.parent_router_id ?? NONE);
  const [uplink, setUplink] = useState(router.uplink_interface ?? "");
  const [mac, setMac] = useState(router.mac_address ?? "");
  const [managementIp, setManagementIp] = useState(router.lan_ip ?? "");
  const [autoDiscovery, setAutoDiscovery] = useState(router.auto_chain_discovery !== false);

  const validParents = useMemo(
    () =>
      allRouters.filter(
        (candidate) =>
          candidate.id !== router.id && !wouldCreateChainCycle(allRouters, router.id, candidate.id),
      ),
    [allRouters, router.id],
  );

  const save = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error("Enter a device name.");
      const trimmedMac = mac.trim();
      const normalizedMac = trimmedMac ? normalizeMac(trimmedMac) : null;
      if (trimmedMac && !normalizedMac) {
        throw new Error("MAC address must look like AA:BB:CC:DD:EE:FF");
      }
      const nextParent = parentId === NONE ? null : parentId;
      if (wouldCreateChainCycle(allRouters, router.id, nextParent)) {
        throw new Error("This chain selection would create a loop.");
      }
      const trimmedManagementIp = managementIp.trim();
      if (trimmedManagementIp && !isIpv4Address(trimmedManagementIp)) {
        throw new Error("Management IP must be a valid IPv4 address");
      }
      const { error } = await supabase
        .from("routers")
        .update({
          name: name.trim(),
          node_role: nodeRole,
          parent_router_id: nextParent,
          uplink_interface: uplink.trim() || null,
          mac_address: normalizedMac,
          lan_ip: trimmedManagementIp || null,
          management_method:
            router.vendor === "mikrotik"
              ? router.management_method
              : nextParent && normalizedMac
                ? "chain_neighbor"
                : null,
          auto_chain_discovery: autoDiscovery,
        })
        .eq("id", router.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Chain settings updated");
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit &amp; Chain: {router.name}</DialogTitle>
          <DialogDescription>
            Configure this device&apos;s role, upstream parent on the chain, MAC address, and
            management IP. Non-MikroTik devices linked under a parent are monitored through the
            upstream router.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor="edit-rname">Name</Label>
            <Input id="edit-rname" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Role</Label>
              <Select value={nodeRole} onValueChange={(v: ChainNodeRole) => setNodeRole(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="router">Router</SelectItem>
                  <SelectItem value="access_point">Access Point (AP)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="edit-uplink">Uplink port</Label>
              <Input
                id="edit-uplink"
                placeholder="ether2"
                value={uplink}
                onChange={(e) => setUplink(e.target.value)}
              />
            </div>
          </div>
          <div>
            <Label>Upstream parent on chain</Label>
            <Select value={parentId} onValueChange={setParentId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>None (Root gateway)</SelectItem>
                {validParents.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} ({p.node_role === "access_point" ? "AP" : "Router"})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="edit-mac">MAC address</Label>
            <Input
              id="edit-mac"
              placeholder="AA:BB:CC:DD:EE:FF"
              value={mac}
              onChange={(e) => setMac(e.target.value)}
              className="font-mono text-xs"
            />
          </div>
          <div>
            <Label htmlFor="edit-management-ip">Management IP</Label>
            <Input
              id="edit-management-ip"
              placeholder="192.168.1.2"
              value={managementIp}
              onChange={(e) => setManagementIp(e.target.value)}
              className="font-mono text-xs"
            />
          </div>
          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <p className="text-sm font-medium">Auto-detect downstream devices</p>
              <p className="text-xs text-muted-foreground">
                Automatically add routers &amp; APs connected downstream by MAC address.
              </p>
            </div>
            <Switch checked={autoDiscovery} onCheckedChange={setAutoDiscovery} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function OmadaControllerSetup({ routerId }: { routerId: string }) {
  const queryClient = useQueryClient();
  const [host, setHost] = useState("");
  const [port, setPort] = useState("8043");
  const [controllerId, setControllerId] = useState("");
  const [version, setVersion] = useState("6.2.0");
  const [siteName, setSiteName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const statusQuery = useQuery({
    queryKey: ["omada-integration", routerId],
    queryFn: () => getOmadaIntegrationStatus({ data: { routerId } }),
  });

  useEffect(() => {
    const status = statusQuery.data;
    if (!status?.configured) return;
    setHost(status.controllerHost);
    setPort(String(status.controllerPort));
    setControllerId(status.controllerId);
    setVersion(status.controllerVersion);
    setSiteName(status.siteName);
    setUsername(status.operatorUsername);
  }, [statusQuery.data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const selectedPort = [433, 443, 8043].find((candidate) => String(candidate) === port);
      if (selectedPort !== 433 && selectedPort !== 443 && selectedPort !== 8043) {
        throw new Error("Choose a supported HTTPS port.");
      }
      return saveOmadaIntegration({
        data: {
          routerId,
          controllerHost: host,
          controllerPort: selectedPort,
          controllerId,
          controllerVersion: version,
          siteName,
          operatorUsername: username,
          operatorPassword: password || undefined,
        },
      });
    },
    onSuccess: async () => {
      setPassword("");
      await queryClient.invalidateQueries({ queryKey: ["omada-integration", routerId] });
      toast.success("Omada Controller settings saved.");
    },
    onError: (error) => toast.error(error.message),
  });

  const testMutation = useMutation({
    mutationFn: () => testOmadaIntegration({ data: { routerId } }),
    onSuccess: () => toast.success("Omada Controller login succeeded."),
    onError: (error) => toast.error(error.message),
  });

  return (
    <section className="mb-3 space-y-4 rounded-lg border bg-muted/30 p-4">
      <div>
        <h3 className="text-sm font-semibold">Omada Controller API</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Configure the Controller 5.0.15–6.2.0 external-portal API. Use a dedicated hotspot
          operator account, not the Controller administrator login. Credentials are encrypted and
          never displayed after saving. The test checks hotspot-operator login; confirmed portal
          payments authorize the client through Omada. The Controller must present a TLS certificate
          trusted by this service; certificate verification is not disabled.
        </p>
      </div>
      {statusQuery.isError && (
        <p role="alert" className="text-xs text-destructive">
          Could not load the saved Omada settings: {statusQuery.error.message}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor={`omada-host-${routerId}`}>Public controller hostname</Label>
          <Input
            id={`omada-host-${routerId}`}
            placeholder="omada.example.com"
            autoComplete="url"
            value={host}
            onChange={(event) => setHost(event.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`omada-port-${routerId}`}>HTTPS management port</Label>
          <Select value={port} onValueChange={setPort}>
            <SelectTrigger id={`omada-port-${routerId}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="8043">8043 (Software Controller)</SelectItem>
              <SelectItem value="433">433 (OC Controller)</SelectItem>
              <SelectItem value="443">443 (custom HTTPS)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor={`omada-controller-id-${routerId}`}>Controller ID</Label>
          <Input
            id={`omada-controller-id-${routerId}`}
            value={controllerId}
            onChange={(event) => setControllerId(event.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`omada-version-${routerId}`}>Controller version</Label>
          <Input
            id={`omada-version-${routerId}`}
            placeholder="6.2.0"
            value={version}
            onChange={(event) => setVersion(event.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`omada-site-${routerId}`}>Site name</Label>
          <Input
            id={`omada-site-${routerId}`}
            value={siteName}
            onChange={(event) => setSiteName(event.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`omada-username-${routerId}`}>Hotspot operator username</Label>
          <Input
            id={`omada-username-${routerId}`}
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
        </div>
        <div className="space-y-1 sm:col-span-2 lg:col-span-3">
          <Label htmlFor={`omada-password-${routerId}`}>
            Hotspot operator password{" "}
            {statusQuery.data?.configured && "(leave blank to keep saved password)"}
          </Label>
          <Input
            id={`omada-password-${routerId}`}
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          onClick={() => saveMutation.mutate()}
          disabled={saveMutation.isPending || statusQuery.isLoading}
        >
          {saveMutation.isPending ? "Saving..." : "Save settings"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => testMutation.mutate()}
          disabled={!statusQuery.data?.configured || testMutation.isPending}
        >
          {testMutation.isPending ? "Testing..." : "Test Controller login"}
        </Button>
      </div>
    </section>
  );
}
