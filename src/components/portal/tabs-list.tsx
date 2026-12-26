import { Activity, RefreshCw, ShoppingBag, Ticket, Tv } from "lucide-react";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

const TRIGGER =
  "h-auto min-h-14 justify-start gap-2 rounded-xl border bg-background px-3 py-2.5 text-left data-[state=active]:border-primary data-[state=active]:bg-primary/10 data-[state=active]:text-foreground data-[state=active]:shadow-none";

/** The portal's menu buttons, shared by the live page and the console preview. */
export function PortalTabsList({
  voucherDisabled,
  phone,
}: {
  voucherDisabled?: boolean;
  /** Keep the two-column phone layout even on a wide screen (preview). */
  phone?: boolean;
}) {
  return (
    <TabsList
      className={cn(
        "grid h-auto w-full grid-cols-2 gap-2 bg-transparent p-0",
        !phone && "sm:grid-cols-3",
      )}
    >
      <TabsTrigger className={TRIGGER} value="buy">
        <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0">
          <span className="block font-semibold">Buy Wi-Fi</span>
          <span className="block text-xs font-normal text-muted-foreground">New plan</span>
        </span>
      </TabsTrigger>
      <TabsTrigger className={TRIGGER} value="reconnect">
        <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0">
          <span className="block font-semibold">Reconnect</span>
          <span className="block text-xs font-normal text-muted-foreground">Paid access</span>
        </span>
      </TabsTrigger>
      <TabsTrigger className={TRIGGER} value="status">
        <Activity className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0">
          <span className="block font-semibold">Check status</span>
          <span className="block text-xs font-normal text-muted-foreground">Active plan</span>
        </span>
      </TabsTrigger>
      <TabsTrigger className={TRIGGER} value="voucher" disabled={voucherDisabled}>
        <Ticket className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0">
          <span className="block font-semibold">Access code</span>
          <span className="block text-xs font-normal text-muted-foreground">
            Receipt or voucher
          </span>
        </span>
      </TabsTrigger>
      <TabsTrigger className={TRIGGER} value="tv">
        <Tv className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0">
          <span className="block font-semibold">TV access</span>
          <span className="block text-xs font-normal text-muted-foreground">Register a TV</span>
        </span>
      </TabsTrigger>
    </TabsList>
  );
}
