import { Activity, RefreshCw, ShoppingBag, Ticket, Tv } from "lucide-react";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";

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
    <TabsList className="pt-tabs grid h-auto w-full grid-cols-5">
      {ITEMS.map(([value, label, Icon]) => (
        <TabsTrigger
          key={value}
          value={value}
          disabled={value === "voucher" && voucherDisabled}
          className="pt-tab min-h-[3.4rem] min-w-0 flex-col gap-1 px-0.5 text-[0.7rem]"
        >
          <Icon className="h-[1.15rem] w-[1.15rem]" aria-hidden="true" />
          {label}
        </TabsTrigger>
      ))}
    </TabsList>
  );
}
