import { useState } from "react";
import { Briefcase, Check, Palette, Sparkles } from "lucide-react";
import { PORTAL_THEME_LIST, type PortalThemeId, type PortalThemeDef } from "@/lib/portal-themes";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ThemeThumb } from "./theme-thumb";

function ThemeCard({
  theme,
  value,
  brand,
  name,
  onChange,
}: {
  theme: PortalThemeDef;
  value: PortalThemeId;
  brand: string;
  name?: string;
  onChange: (id: PortalThemeId) => void;
}) {
  const checked = value === theme.id;
  return (
    <label
      className={`group relative flex cursor-pointer flex-col gap-3 rounded-2xl border p-3 transition-all focus-within:ring-2 focus-within:ring-ring ${
        checked
          ? "border-primary bg-primary/5 shadow-sm ring-2 ring-primary"
          : "bg-card hover:-translate-y-0.5 hover:border-muted-foreground/40 hover:shadow-md"
      }`}
    >
      <input
        type="radio"
        name="portal-theme"
        value={theme.id}
        checked={checked}
        onChange={() => onChange(theme.id)}
        className="sr-only"
      />
      <div className="relative rounded-xl bg-muted/60 px-3 py-4">
        <ThemeThumb themeId={theme.id} brand={brand} name={name} />
        {checked && (
          <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground shadow-sm">
            <Check className="h-3 w-3" aria-hidden /> Selected
          </span>
        )}
      </div>
      <div className="space-y-1 px-0.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold leading-none text-foreground">{theme.name}</span>
          <span className="flex shrink-0 gap-1">
            {theme.dark && (
              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Dark
              </span>
            )}
            {theme.ownPalette && (
              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Own colours
              </span>
            )}
          </span>
        </div>
        <span className="block text-xs leading-snug text-muted-foreground">{theme.tagline}</span>
        <span className="block border-t border-border/60 pt-1.5 text-[11px] leading-snug text-muted-foreground/80">
          Best for: {theme.bestFor}
        </span>
      </div>
    </label>
  );
}

/** Grouped radio selector of year-round, optional seasonal, and custom portal designs. */
export function ThemePicker({
  value,
  onChange,
  brand,
  name,
}: {
  value: PortalThemeId;
  onChange: (id: PortalThemeId) => void;
  brand: string;
  /** The ISP's name, shown in the thumbnails. */
  name?: string;
}) {
  const businessThemes = PORTAL_THEME_LIST.filter((t) =>
    [
      "classic",
      "midnight",
      "ticket",
      "block",
      "venue",
      "lite",
      "corporate",
      "neon",
      "cafe",
    ].includes(t.id),
  );

  const holidayThemes = PORTAL_THEME_LIST.filter((t) =>
    ["festive", "celebration", "tropical", "ramadan", "safari"].includes(t.id),
  );

  const customThemes = PORTAL_THEME_LIST.filter((t) => ["custom"].includes(t.id));

  // Default active tab based on selected value
  const initialTab = holidayThemes.some((t) => t.id === value)
    ? "holidays"
    : customThemes.some((t) => t.id === value)
      ? "custom"
      : "business";

  const [activeTab, setActiveTab] = useState(initialTab);

  return (
    <fieldset className="space-y-4">
      <legend className="sr-only">Portal theme</legend>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full sm:w-auto grid-cols-3 max-w-md">
          <TabsTrigger value="business" className="text-xs gap-1.5">
            <Briefcase className="h-3.5 w-3.5" />
            Year-round
          </TabsTrigger>
          <TabsTrigger value="holidays" className="text-xs gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            Seasonal (optional)
          </TabsTrigger>
          <TabsTrigger value="custom" className="text-xs gap-1.5">
            <Palette className="h-3.5 w-3.5 text-primary" />
            Custom Studio
          </TabsTrigger>
        </TabsList>

        <TabsContent value="business" className="mt-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {businessThemes.map((t) => (
              <ThemeCard
                key={t.id}
                theme={t}
                value={value}
                brand={brand}
                name={name}
                onChange={onChange}
              />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="holidays" className="mt-4">
          <div className="mb-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-400 flex items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>
              Optional holiday and event styles. Each one ships its own colours, so your brand
              colour does not change them. The year-round designs work for everyday access.
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {holidayThemes.map((t) => (
              <ThemeCard
                key={t.id}
                theme={t}
                value={value}
                brand={brand}
                name={name}
                onChange={onChange}
              />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="custom" className="mt-4">
          <div className="mb-3 rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground flex items-center gap-2">
            <Palette className="h-4 w-4 text-primary shrink-0" />
            <span>
              Custom Studio gives you complete freedom: upload your custom wallpaper, logo, and
              brand colors below.
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {customThemes.map((t) => (
              <ThemeCard
                key={t.id}
                theme={t}
                value={value}
                brand={brand}
                name={name}
                onChange={onChange}
              />
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </fieldset>
  );
}
