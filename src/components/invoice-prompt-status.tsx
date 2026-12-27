import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getPlatformStkStatus } from "@/lib/platform-invoice.functions";

const SLOW_AFTER_MS = 90_000;

/** Follows one M-Pesa prompt until the invoice is paid or the prompt fails. */
export function InvoicePromptStatus({
  paymentId,
  onSettled,
}: {
  paymentId: string;
  /** Called once the prompt can be sent again (it failed). */
  onSettled: () => void;
}) {
  const queryClient = useQueryClient();
  const [slow, setSlow] = useState(false);
  const { data, isError } = useQuery({
    queryKey: ["platform-stk-status", paymentId],
    queryFn: () => getPlatformStkStatus({ data: { paymentId } }),
    refetchInterval: (query) =>
      query.state.data && query.state.data.state !== "waiting" ? false : 3000,
  });
  const state = data?.state ?? "waiting";

  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (state === "waiting") return;
    if (state === "paid") toast.success("Payment received. Invoice marked as paid.");
    if (state === "failed") onSettled();
    if (state === "failed")
      toast.error("Payment was not completed. You can send the prompt again.");
    void queryClient.invalidateQueries({ queryKey: ["tenant-platform-invoices"] });
    // Run once per outcome.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const Icon = state === "paid" ? CheckCircle2 : state === "waiting" ? Loader2 : XCircle;
  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print mt-4 flex items-center gap-3 rounded-xl border bg-muted/50 p-4 text-sm"
    >
      <Icon
        className={`h-5 w-5 shrink-0 ${state === "waiting" ? "animate-spin text-primary" : ""}`}
        aria-hidden="true"
      />
      <p>
        {state === "paid"
          ? "Payment received. This invoice is paid."
          : state === "failed"
            ? "Payment was not completed."
            : state === "review"
              ? "Payment received but it needs review. Contact platform support before paying again."
              : isError
                ? "Could not check the payment. Retrying…"
                : slow
                  ? "No confirmation yet. If you have paid, do not pay again; submit the transaction code below."
                  : "Waiting for payment. Enter your M-Pesa PIN on your phone…"}
      </p>
    </div>
  );
}
