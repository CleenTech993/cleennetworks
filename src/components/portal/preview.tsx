import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs } from "@/components/ui/tabs";
import {
  PORTAL_THEMES,
  bestValuePlanId,
  portalAccent,
  type PortalThemeId,
} from "@/lib/portal-themes";
import { planListClass, type PortalAnimation, type PortalLayout } from "@/lib/portal-options";
import { PortalHeader } from "./header";
import { PlanOption, type PortalPlan } from "./plan-option";
import { PortalThemeFrame } from "./theme-frame";
import { PortalTabsList } from "./tabs-list";

const SAMPLE_PLANS: PortalPlan[] = [
  {
    id: "a",
    name: "Quick browse",
    price: 10,
    duration_value: 30,
    duration_unit: "minutes",
    download_kbps: 2000,
  },
  {
    id: "b",
    name: "Evening",
    price: 30,
    duration_value: 3,
    duration_unit: "hours",
    download_kbps: 5000,
  },
  {
    id: "c",
    name: "Full day",
    price: 100,
    duration_value: 1,
    duration_unit: "days",
    download_kbps: 10000,
  },
];

export interface PortalPreviewProps {
  themeId: PortalThemeId;
  brand: string;
  name: string;
  logoUrl?: string | null;
  backgroundUrl?: string | null;
  welcomeText?: string | null;
  /** The ISP's own plans; samples are shown until there are some. */
  plans?: PortalPlan[];
  voucherDisabled?: boolean;
  layout?: PortalLayout;
  animation?: PortalAnimation;
}

/**
 * The real portal chrome (same header, plan list, tabs, inputs and buttons the customer sees)
 * filled with the ISP's plans, so what the ISP previews is what their customers get.
 */
export function PortalPreview({
  themeId,
  brand,
  name,
  logoUrl,
  backgroundUrl,
  welcomeText,
  plans,
  voucherDisabled,
  layout = "list",
  animation,
}: PortalPreviewProps) {
  const theme = PORTAL_THEMES[themeId];
  const accent = portalAccent(themeId, brand);
  const list = plans?.length ? plans : SAMPLE_PLANS;
  const bestId = bestValuePlanId(list);
  // Start with a plan chosen so the preview also shows the selected state.
  const [picked, setPicked] = useState<string | null>(list[1]?.id ?? null);

  return (
    <PortalThemeFrame
      animation={animation}
      themeId={themeId}
      brand={brand}
      backgroundUrl={backgroundUrl}
      className="min-h-full"
    >
      <PortalHeader
        theme={theme}
        name={name}
        logoUrl={logoUrl}
        backgroundUrl={backgroundUrl}
        welcomeText={welcomeText || "Get online in seconds: pay with M-Pesa or use a voucher code."}
        accent={accent}
      />
      <div className={theme.sheet ? "pt-sheet pt-6" : undefined}>
        <div className="mx-auto max-w-xl px-4 pb-10">
          <section className="pt-surface rounded-2xl border bg-card p-4">
            <Tabs defaultValue="buy">
              <PortalTabsList voucherDisabled={voucherDisabled} />
            </Tabs>
            <div className={`mt-4 ${planListClass(layout)}`}>
              {list.map((p) => (
                <PlanOption
                  layout={layout}
                  badge={p.id === bestId ? "Best value" : null}
                  key={p.id}
                  theme={theme}
                  plan={p}
                  selected={picked === p.id}
                  onSelect={() => setPicked(p.id)}
                  accent={accent}
                />
              ))}
            </div>
            <div className="mt-5">
              <Label htmlFor={`pv-phone-${themeId}`}>M-Pesa phone</Label>
              <Input
                id={`pv-phone-${themeId}`}
                inputMode="tel"
                placeholder="07XXXXXXXX"
                className="mt-1"
                readOnly
              />
            </div>
            <Button
              type="button"
              className="pt-btn mt-4 w-full"
              style={{ backgroundColor: accent }}
            >
              Pay with M-Pesa
            </Button>
          </section>
        </div>
      </div>
    </PortalThemeFrame>
  );
}
