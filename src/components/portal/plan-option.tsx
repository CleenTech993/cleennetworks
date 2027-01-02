import { Check, Clock, Tv, Zap } from "lucide-react";
import { formatDuration } from "@/lib/duration";
import { formatSpeed } from "@/lib/pppoe";
import { speedBars, type PortalThemeDef } from "@/lib/portal-themes";
import { cn } from "@/lib/utils";
import type { PortalLayout } from "@/lib/portal-options";

export interface PortalPlan {
  id: string;
  name: string;
  price: number | string;
  duration_value: number | null;
  duration_unit: string | null;
  download_kbps: number | null;
  kind?: string;
}

interface PlanOptionProps {
  theme: PortalThemeDef;
  plan: PortalPlan;
  selected: boolean;
  onSelect: () => void;
  /** Brand fill colour (already adjusted for the theme). */
  accent: string;
  layout?: PortalLayout;
  /** Small ribbon on the card, e.g. "Best value". */
  badge?: string | null;
}

function SignalBars({ kbps }: { kbps: number | null }) {
  const n = speedBars(kbps);
  return (
    <span
      className="pt-bars shrink-0"
      role="img"
      aria-label={n ? `Speed: ${n} of 4 bars` : "Speed not set"}
    >
      {[1, 2, 3, 4].map((i) => (
        <i key={i} data-on={n >= i ? "" : undefined} />
      ))}
    </span>
  );
}

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background";

function Price({ plan }: { plan: PortalPlan }) {
  const amount = Number(plan.price).toLocaleString("en-US", { maximumFractionDigits: 0 });
  return (
    <span className="pt-plan__price">
      <small>KES</small>
      {amount}
    </span>
  );
}

/** One selectable plan. The markup differs per theme; the data and behaviour do not. */
export function PlanOption({
  theme,
  plan,
  selected,
  onSelect,
  accent,
  layout,
  badge,
}: PlanOptionProps) {
  const priceText = `KES ${Number(plan.price).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  const duration = formatDuration(plan.duration_value, plan.duration_unit);
  const speed = plan.download_kbps ? formatSpeed(plan.download_kbps) : null;
  const isTv = plan.kind === "hotspot_tv";
  const detail = [isTv ? "One phone + one TV" : null, duration, speed].filter(Boolean).join(" · ");
  const press = { type: "button" as const, onClick: onSelect, "aria-pressed": selected };

  const chips = (
    <span className="pt-plan__meta">
      {duration && (
        <span className="pt-chip">
          <Clock aria-hidden />
          {duration}
        </span>
      )}
      {speed && (
        <span className="pt-chip">
          <Zap aria-hidden />
          {speed}
        </span>
      )}
      {isTv && (
        <span className="pt-chip">
          <Tv aria-hidden />
          Phone + TV
        </span>
      )}
    </span>
  );
  const ribbon = badge ? <span className="pt-badge">{badge}</span> : null;
  const sizeClass =
    layout === "grid" ? "pt-plan--grid" : layout === "compact" ? "pt-plan--compact" : "";

  // Grid and compact layouts are a chosen shape, so they use the same card in every theme.
  if (layout === "grid" || layout === "compact" || theme.plan === "card") {
    return (
      <button
        {...press}
        aria-label={`${plan.name}, ${detail}, ${priceText}`}
        className={cn("pt-plan", sizeClass, FOCUS)}
      >
        {ribbon}
        <span className="pt-plan__radio" aria-hidden>
          <Check />
        </span>
        <span className="pt-plan__main">
          <span className="pt-plan__name">{plan.name}</span>
          {chips}
        </span>
        <Price plan={plan} />
      </button>
    );
  }

  switch (theme.plan) {
    case "ticket": {
      const unit = (plan.duration_unit ?? "").replace(/s$/, "");
      return (
        <button {...press} className={cn("pt-ticket", FOCUS)}>
          {ribbon}
          <span className="pt-ticket__stub">
            <span className="pt-ticket__num">{plan.duration_value ?? "–"}</span>
            <span className="pt-ticket__unit">{plan.duration_value === 1 ? unit : `${unit}s`}</span>
          </span>
          <span className="pt-ticket__body">
            <span className="pt-ticket__text">
              <span className="pt-plan__name">{plan.name}</span>
              {(speed || isTv) && (
                <span className="mt-1 block text-xs text-muted-foreground">
                  {[isTv ? "Phone + TV" : null, speed].filter(Boolean).join(" · ")}
                </span>
              )}
            </span>
            <Price plan={plan} />
          </span>
        </button>
      );
    }

    case "block":
      return (
        <button
          {...press}
          className={cn(
            "pt-surface block w-full rounded-xl border bg-card p-4 text-left transition-colors",
            FOCUS,
          )}
          style={selected ? { backgroundColor: accent, color: "var(--pt-on-accent)" } : undefined}
        >
          <span className="flex items-center justify-between gap-3">
            <span className="min-w-0">
              <span className="pt-heading block break-words text-lg font-extrabold leading-tight">
                {plan.name}
              </span>
              <span
                className={cn(
                  "block text-xs font-medium",
                  selected ? "opacity-90" : "text-muted-foreground",
                )}
              >
                {detail}
              </span>
            </span>
            <span className="pt-heading shrink-0 text-xl font-extrabold tabular-nums">
              {priceText}
            </span>
          </span>
        </button>
      );

    case "leader":
      return (
        <button {...press} className={cn("block w-full py-2 text-left", FOCUS)}>
          <span className="flex items-baseline gap-2">
            <span className="pt-dot" data-on={selected ? "" : undefined} aria-hidden />
            <span className={cn("shrink-0", selected ? "font-bold" : "font-medium")}>
              {plan.name}
            </span>
            <span className="pt-leader" aria-hidden />
            <span className="shrink-0 font-semibold tabular-nums">{priceText}</span>
          </span>
          <span className="mt-0.5 block pl-6 text-xs text-muted-foreground">{detail}</span>
        </button>
      );

    case "bars":
    default:
      return (
        <button
          {...press}
          aria-label={`${plan.name}, ${detail}, ${priceText}`}
          className={cn("pt-plan", FOCUS)}
        >
          {ribbon}
          <span className="pt-plan__lead">
            <SignalBars kbps={plan.download_kbps} />
          </span>
          <span className="pt-plan__main">
            <span className="pt-plan__name">{plan.name}</span>
            {chips}
          </span>
          <Price plan={plan} />
        </button>
      );
  }
}
