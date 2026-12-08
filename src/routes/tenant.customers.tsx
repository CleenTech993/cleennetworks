import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, Search, RefreshCw } from "lucide-react";
import { PageHeader, EmptyState } from "@/components/dashboard-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { randomCode, addDuration } from "@/lib/codes";
import { hasAnyRole } from "@/lib/permissions";
import { CustomerEquipmentDialog, useEquipmentByCustomer } from "@/components/customer-equipment";
import { CustomerProfileDialog } from "@/components/customer-profile-dialog";
import { useTenantLabels } from "@/hooks/use-tenant-customization";
import { formatTenantDate } from "@/lib/tenant-customization";

export const Route = createFileRoute("/tenant/customers")({
  head: () => ({
    meta: [
      { title: "Customers — Tenant console" },
      { name: "description", content: "Search, add and reconnect hotspot and PPPoE customers." },
    ],
  }),
  component: Customers,
});

type Customer = {
  id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  customer_type: string;
  status: string;
  pppoe_username: string | null;
  package_id: string | null;
  router_id: string | null;
  static_ip: string | null;
  expires_at: string | null;
  created_at: string;
  last_ip: string | null;
  last_seen_at: string | null;
  data_used_bytes: number;
  usage_bytes_in: number;
  usage_bytes_out: number;
};

const emptyForm = {
  full_name: "",
  phone: "",
  customer_type: "hotspot",
  pppoe_username: "",
  pppoe_password: "",
  package_id: "",
  router_id: "",
};

function Customers() {
  const { labels } = useTenantLabels();
  const { roles } = Route.useRouteContext();
  const canActivatePppoe = hasAnyRole(roles, ["tenant_admin", "super_admin"]);
  // Equipment is visible to the roles that can see inventory (not billing agents).
  const canSeeEquipment = hasAnyRole(roles, ["tenant_admin", "technician", "support_staff"]);
  const equipmentByCustomer = useEquipmentByCustomer();
  const [equipmentFor, setEquipmentFor] = useState<Customer | null>(null);
  const [profileFor, setProfileFor] = useState<Customer | null>(null);
  const qc = useQueryClient();
  const { tenantId } = useAuth();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [form, setForm] = useState(emptyForm);

  const { data: customers, isLoading } = useQuery({
    queryKey: ["customers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("customers")
        .select(
          "id,full_name,phone,email,customer_type,status,pppoe_username,package_id,router_id,static_ip,expires_at,created_at,last_ip,last_seen_at,data_used_bytes,usage_bytes_in,usage_bytes_out",
        )
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Customer[];
    },
  });
  const { data: packages } = useQuery({
    queryKey: ["packages-min"],
    queryFn: async () =>
      (
        await supabase
          .from("packages")
          .select("id,name,kind,duration_value,duration_unit")
          .eq("active", true)
      ).data ?? [],
  });
  const { data: routers } = useQuery({
    queryKey: ["routers-min"],
    queryFn: async () => (await supabase.from("routers").select("id,name")).data ?? [],
  });
  const { data: receipts } = useQuery({
    queryKey: ["payments-receipts"],
    queryFn: async () =>
      (
        await supabase
          .from("payments")
          .select("phone,mpesa_receipt,voucher_code")
          .not("mpesa_receipt", "is", null)
          .limit(1000)
      ).data ?? [],
  });

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s || !customers) return customers ?? [];
    const phones = new Set(
      (receipts ?? [])
        .filter(
          (r) =>
            r.mpesa_receipt?.toLowerCase().includes(s) || r.voucher_code?.toLowerCase().includes(s),
        )
        .map((r) => r.phone),
    );
    return customers.filter(
      (c) =>
        [c.full_name, c.phone, c.pppoe_username].some((v) => v?.toLowerCase().includes(s)) ||
        (c.phone && phones.has(c.phone)),
    );
  }, [q, customers, receipts]);

  const create = useMutation({
    mutationFn: async () => {
      if (!tenantId) throw new Error("No tenant");
      const isPppoe = form.customer_type === "pppoe";
      if (
        isPppoe &&
        (!/^[A-Za-z0-9._@-]{3,64}$/.test(form.pppoe_username) ||
          !/^[A-Za-z0-9._@-]{4,64}$/.test(form.pppoe_password))
      )
        throw new Error("Username/password: letters, numbers, . _ @ - only (min 3/4 chars)");
      const pkg = packages?.find((p) => p.id === form.package_id);
      const { error } = await supabase.from("customers").insert({
        tenant_id: tenantId,
        full_name: form.full_name,
        phone: form.phone,
        customer_type: form.customer_type,
        status: isPppoe && !canActivatePppoe ? "suspended" : "active",
        pppoe_username: isPppoe ? form.pppoe_username : null,
        pppoe_password: isPppoe ? form.pppoe_password : null,
        package_id: form.package_id || null,
        router_id: form.router_id || null,
        expires_at: pkg ? addDuration(pkg.duration_value, pkg.duration_unit).toISOString() : null,
      });
      if (error) throw error;
      return isPppoe && !canActivatePppoe;
    },
    onSuccess: (requiresAdminActivation) => {
      toast.success(
        requiresAdminActivation
          ? "Customer added as suspended; an administrator must activate service"
          : "Customer added — router picks it up within 2 minutes",
      );
      qc.invalidateQueries({ queryKey: ["customers"] });
      setOpen(false);
      setForm(emptyForm);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div>
      <PageHeader
        title={labels.customers}
        description={`Hotspot and ${labels.pppoe} subscribers.`}
        action={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4" /> Add customer
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>New customer</DialogTitle>
              </DialogHeader>
              <div className="grid gap-3">
                <div>
                  <Label>Full name</Label>
                  <Input
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Phone</Label>
                  <Input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="2547XXXXXXXX"
                  />
                </div>
                <div>
                  <Label>Type</Label>
                  <Select
                    value={form.customer_type}
                    onValueChange={(v) =>
                      setForm({
                        ...form,
                        customer_type: v,
                        pppoe_password:
                          v === "pppoe" && !form.pppoe_password
                            ? randomCode(8)
                            : form.pppoe_password,
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hotspot">Hotspot</SelectItem>
                      <SelectItem value="pppoe">PPPoE</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {form.customer_type === "pppoe" && (
                  <>
                    <div>
                      <Label>PPPoE username</Label>
                      <Input
                        value={form.pppoe_username}
                        onChange={(e) => setForm({ ...form, pppoe_username: e.target.value })}
                        placeholder="e.g. john.house12"
                      />
                    </div>
                    <div>
                      <Label>PPPoE password</Label>
                      <div className="flex gap-2">
                        <Input
                          value={form.pppoe_password}
                          onChange={(e) => setForm({ ...form, pppoe_password: e.target.value })}
                          className="font-mono"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => setForm({ ...form, pppoe_password: randomCode(8) })}
                        >
                          <RefreshCw className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </>
                )}
                <div>
                  <Label>Package</Label>
                  <Select
                    value={form.package_id}
                    onValueChange={(v) => setForm({ ...form, package_id: v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select package" />
                    </SelectTrigger>
                    <SelectContent>
                      {packages?.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Router (optional — blank means all routers)</Label>
                  <Select
                    value={form.router_id}
                    onValueChange={(v) => setForm({ ...form, router_id: v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="All routers" />
                    </SelectTrigger>
                    <SelectContent>
                      {routers?.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button
                  onClick={() => create.mutate()}
                  disabled={create.isPending || !form.full_name}
                >
                  Create
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="relative mb-4 max-w-md">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          className="pl-9"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, phone, PPPoE username or M-Pesa code"
        />
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : !filtered.length ? (
        <EmptyState
          title="No customers"
          description={
            q ? "No customer matches your search." : "Add your first hotspot or PPPoE customer."
          }
        />
      ) : (
        <div className="rounded-xl border bg-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 text-left">Name</th>
                <th className="px-4 py-2.5 text-left">Phone</th>
                <th className="px-4 py-2.5 text-left">Type</th>
                <th className="px-4 py-2.5 text-left">Status</th>
                <th className="px-4 py-2.5 text-left">Expires</th>
                {canSeeEquipment && <th className="px-4 py-2.5 text-left">Equipment</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id} className="border-t">
                  <td className="px-4 py-2.5">
                    <Button
                      variant="link"
                      className="h-auto p-0 text-left font-medium"
                      onClick={() => setProfileFor(c)}
                    >
                      {c.full_name || "Unnamed customer"}
                    </Button>
                    {c.pppoe_username && (
                      <div className="font-mono text-xs text-muted-foreground">
                        {c.pppoe_username}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2.5">{c.phone ?? "—"}</td>
                  <td className="px-4 py-2.5">
                    <Badge variant="outline">{c.customer_type}</Badge>
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge variant={c.status === "active" ? "default" : "secondary"}>
                      {c.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">
                    {formatTenantDate(c.expires_at)}
                  </td>
                  {canSeeEquipment && (
                    <td className="px-4 py-2.5">
                      <Button size="sm" variant="ghost" onClick={() => setEquipmentFor(c)}>
                        {equipmentByCustomer.get(c.id)?.length
                          ? `${equipmentByCustomer.get(c.id)!.length} device${equipmentByCustomer.get(c.id)!.length === 1 ? "" : "s"}`
                          : "View"}
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {equipmentFor && (
        <CustomerEquipmentDialog
          customer={equipmentFor}
          devices={equipmentByCustomer.get(equipmentFor.id) ?? []}
          onClose={() => setEquipmentFor(null)}
        />
      )}
      {profileFor && tenantId && (
        <CustomerProfileDialog
          customer={profileFor}
          tenantId={tenantId}
          packageName={packages?.find((pkg) => pkg.id === profileFor.package_id)?.name ?? null}
          routerName={routers?.find((router) => router.id === profileFor.router_id)?.name ?? null}
          canSeeEquipment={canSeeEquipment}
          canSeeDocuments={canSeeEquipment}
          onViewEquipment={() => {
            setEquipmentFor(profileFor);
            setProfileFor(null);
          }}
          onClose={() => setProfileFor(null)}
        />
      )}
    </div>
  );
}
