import { Check, Copy, Package, Truck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  getOrderTrackingStep,
  ORDER_TRACKING_STEPS,
  SHOP_CATEGORY_ICONS,
} from "@/lib/device-shop-catalog";

export interface ShopOrderEventItem {
  id: string;
  status: string;
  title: string;
  detail: string;
  created_at: string;
}

export function ShopProductThumbnail({
  name,
  category,
  imageUrl,
  className = "h-40 w-full",
}: {
  name: string;
  category: string;
  imageUrl: string | null | undefined;
  className?: string;
}) {
  const Icon = SHOP_CATEGORY_ICONS[category] ?? Package;
  if (imageUrl) {
    return (
      <div className={`overflow-hidden rounded-xl border bg-muted/30 ${className}`}>
        <img src={imageUrl} alt={name} className="h-full w-full object-cover" loading="lazy" />
      </div>
    );
  }
  return (
    <div
      className={`grid place-items-center rounded-xl border border-dashed bg-primary/5 text-primary ${className}`}
    >
      <Icon className="h-8 w-8 opacity-80" />
    </div>
  );
}

export function ShopOrderTrackingTimeline({
  status,
  courierName,
  trackingReference,
  estimatedDeliveryAt,
  events,
}: {
  status: string;
  courierName?: string | null;
  trackingReference?: string | null;
  estimatedDeliveryAt?: string | null;
  events: readonly ShopOrderEventItem[];
}) {
  const [copied, setCopied] = useState(false);
  const activeStep = getOrderTrackingStep(status);

  const copyTracking = async () => {
    if (!trackingReference) return;
    try {
      await navigator.clipboard.writeText(trackingReference);
      setCopied(true);
      toast.success("Tracking reference copied.");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy tracking reference.");
    }
  };

  return (
    <div className="space-y-4">
      {activeStep >= 0 ? (
        <div className="rounded-xl border bg-muted/20 p-3">
          <div className="grid grid-cols-5 gap-1.5">
            {ORDER_TRACKING_STEPS.map((step, index) => {
              const reached = index <= activeStep;
              const current = index === activeStep;
              return (
                <div key={step.key} className="space-y-1.5">
                  <div
                    className={`h-1.5 rounded-full transition-colors ${
                      reached ? "bg-primary" : "bg-muted"
                    }`}
                  />
                  <div className="flex items-center gap-1">
                    <span
                      className={`grid h-4 w-4 shrink-0 place-items-center rounded-full text-[10px] font-semibold ${
                        reached
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {reached && !current ? <Check className="h-2.5 w-2.5" /> : index + 1}
                    </span>
                    <span
                      className={`truncate text-[11px] ${
                        current
                          ? "font-semibold text-foreground"
                          : reached
                            ? "font-medium text-foreground/80"
                            : "text-muted-foreground"
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
          This order was cancelled and any reserved stock was released.
        </div>
      )}

      {(courierName || trackingReference || estimatedDeliveryAt) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-background px-3 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {courierName && (
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Truck className="h-3.5 w-3.5 text-primary" />
                {courierName}
              </span>
            )}
            {trackingReference && (
              <span>
                <span className="text-muted-foreground">Tracking:</span>{" "}
                <strong className="font-mono font-semibold">{trackingReference}</strong>
              </span>
            )}
            {estimatedDeliveryAt && (
              <span>
                <span className="text-muted-foreground">Est. delivery:</span>{" "}
                <strong className="font-medium">
                  {new Date(estimatedDeliveryAt).toLocaleDateString()}
                </strong>
              </span>
            )}
          </div>
          {trackingReference && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs"
              onClick={() => void copyTracking()}
            >
              {copied ? <Check className="mr-1 h-3 w-3" /> : <Copy className="mr-1 h-3 w-3" />}
              {copied ? "Copied" : "Copy"}
            </Button>
          )}
        </div>
      )}

      {events.length > 0 && (
        <ol className="space-y-2.5 border-l pl-3.5 text-xs">
          {events.map((event) => (
            <li key={event.id} className="relative">
              <span className="absolute -left-[19px] top-1 h-2 w-2 rounded-full bg-primary" />
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-medium text-foreground">{event.title}</span>
                <span className="text-[11px] text-muted-foreground">
                  {new Date(event.created_at).toLocaleString()}
                </span>
              </div>
              {event.detail && <p className="mt-0.5 text-muted-foreground">{event.detail}</p>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
