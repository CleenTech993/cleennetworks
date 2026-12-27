import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

/** Stays on every tenant page, with no dismiss button, until issued invoices are paid. */
export function UnpaidInvoiceAlert({ tenantId }: { tenantId: string }) {
  const { data } = useQuery({
    // Shares the billing page's key prefix, so a confirmed payment refreshes it at once.
    queryKey: ["tenant-platform-invoices", "alert", tenantId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("platform_commissions")
        .select("commission_amount,due_at")
        .eq("tenant_id", tenantId)
        .eq("status", "pending")
        .not("invoice_number", "is", null);
      if (error) throw error;
      return data;
    },
    refetchInterval: 30_000,
  });
  if (!data?.length) return null;

  const total = data.reduce((sum, i) => sum + Number(i.commission_amount), 0);
  const due = Math.min(...data.map((i) => new Date(i.due_at ?? "").getTime()).filter(Boolean));
  const overdue = due <= Date.now();
  return (
    <div
      role="alert"
      className={`mb-5 flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 text-sm ${
        overdue ? "border-destructive/50 bg-destructive/10" : "border-amber-500/50 bg-amber-500/10"
      }`}
    >
      <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          {data.length === 1 ? "Platform invoice" : `${data.length} platform invoices`}{" "}
          {overdue ? "overdue" : "awaiting payment"}
        </p>
        <p>
          KES {total.toLocaleString("en-KE", { minimumFractionDigits: 2 })}
          {Number.isFinite(due) &&
            ` · due ${new Intl.DateTimeFormat("en-KE", {
              dateStyle: "medium",
              timeZone: "Africa/Nairobi",
            }).format(due)}`}
        </p>
      </div>
      <Link to="/tenant/billing" className="font-semibold underline underline-offset-4">
        View and pay
      </Link>
    </div>
  );
}
