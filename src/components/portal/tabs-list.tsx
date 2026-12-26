import { Activity, RefreshCw, ShoppingBag, Ticket, Tv } from "lucide-react";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

const ITEMS = [
  ["buy", "Buy", ShoppingBag],
  ["reconnect", "Reconnect", RefreshCw],
  ["status", "Status", Activity],
  ["voucher", "Code", Ticket],
  ["tv", "TV", Tv],
] as const;

/** The portal's menu, shared by the live page and the console preview. */
export function PortalTabsList({ voucherDisabled }: { voucherDisabled?: boolean }) {
  return (
    <TabsList className="grid h-auto w-full grid-cols-5 gap-1 rounded-xl p-1">
      {ITEMS.map(([value, label, Icon]) => (
        <TabsTrigger
          key={value}
          value={value}
          disabled={value === "voucher" && voucherDisabled}
          className="min-h-14 min-w-0 flex-col gap-1 rounded-lg px-0.5 text-xs"
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
          {label}
        </TabsTrigger>
      ))}
    </TabsList>
  );
}
