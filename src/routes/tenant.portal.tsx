import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Sparkles,
  Palette,
  Upload,
  Image as ImageIcon,
  Check,
  RefreshCw,
  Wand2,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { PortalPreview } from "@/components/portal/preview";
import { ThemePicker } from "@/components/portal/theme-picker";
import { parseHotspotDestinationUrl } from "@/lib/hotspot-redirect";
import { ImageUploader } from "@/components/portal/image-uploader";
import {
  PORTAL_ANIMATIONS,
  PORTAL_LAYOUTS,
  resolveAnimation,
  resolveLayout,
  type PortalAnimation,
  type PortalLayout,
} from "@/lib/portal-options";
import {
  normalizeHex,
  resolveThemeId,
  PORTAL_THEMES,
  type PortalThemeId,
} from "@/lib/portal-themes";

const BACKGROUNDS = [
  ["night-sky", "Night sky"],
  ["savanna-sunset", "Savanna sunset"],
  ["highland-dawn", "Highland dawn"],
  ["city-lights", "City lights"],
  ["ocean", "Ocean"],
  ["celebration", "Celebration"],
] as const;

export const Route = createFileRoute("/tenant/portal")({
  head: () => ({
    meta: [
      { title: "Captive Portal Branding & Themes — Tenant Console" },
      {
        name: "description",
        content:
          "Choose year-round captive portal themes, customize branding, or optionally use seasonal styles.",
      },
    ],
  }),
  component: PortalSettings,
});

const CURATED_PALETTES = [
  { name: "Electric Blue", color: "#0ea5e9" },
  { name: "Ruby", color: "#e11d48" },
  { name: "Gold", color: "#f59e0b" },
  { name: "Emerald", color: "#10b981" },
  { name: "Royal Purple", color: "#8b5cf6" },
  { name: "Sunset Terracotta", color: "#ea580c" },
  { name: "Midnight Obsidian", color: "#18181b" },
];

const PORTAL_STYLE_PRESETS = [
  {
    name: "Professional",
    theme: "corporate" as PortalThemeId,
    color: "#2563eb",
    welcome: "Welcome to our Wi-Fi. Choose a plan to get connected.",
  },
  {
    name: "Neon Network",
    theme: "neon" as PortalThemeId,
    color: "#06b6d4",
    welcome: "Welcome online. Choose the plan that fits your session.",
  },
  {
    name: "Cafe & Co-working",
    theme: "cafe" as PortalThemeId,
    color: "#15803d",
    welcome: "Welcome. Connect to our guest Wi-Fi in just a few steps.",
  },
  {
    name: "Classic Wi-Fi",
    theme: "classic" as PortalThemeId,
    color: "#0ea5e9",
    welcome: "Welcome to our Wi-Fi. Choose a plan and connect.",
  },
  {
    name: "Quick Connect",
    theme: "lite" as PortalThemeId,
    color: "#16a34a",
    welcome: "Choose a Wi-Fi plan to get online.",
  },
  {
    name: "Guest Venue",
    theme: "venue" as PortalThemeId,
    color: "#0284c7",
    welcome: "Welcome, guest. Select your Wi-Fi plan to connect.",
  },
];

function PortalSettings() {
  const { tenantId } = useAuth();
  const qc = useQueryClient();

  const { data, isLoading: portalLoading } = useQuery({
    queryKey: ["captive-portal", tenantId],
    enabled: !!tenantId,
    queryFn: async () => {
      const { data } = await supabase
        .from("captive_portals")
        .select("*")
        .eq("tenant_id", tenantId!)
        .maybeSingle();
      return data;
    },
  });

  const { data: tenant } = useQuery({
    queryKey: ["tenant-name", tenantId],
    enabled: !!tenantId,
    queryFn: async () => {
      const { data } = await supabase
        .from("tenants")
        .select("name")
        .eq("id", tenantId!)
        .maybeSingle();
      return data;
    },
  });

  // Same filter and order as the live portal (api/public/portal.$slug).
  const { data: plans } = useQuery({
    queryKey: ["portal-preview-plans", tenantId],
    enabled: !!tenantId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("packages")
        .select("id,name,price,duration_value,duration_unit,download_kbps")
        .eq("tenant_id", tenantId!)
        .eq("active", true)
        .in("kind", ["hotspot", "voucher", "hotspot_tv"])
        .order("price");
      if (error) throw error;
      return data;
    },
  });

  const [form, setForm] = useState({
    theme: "classic" as PortalThemeId,
    primary_color: "#0ea5e9",
    logo_url: "",
    background_url: "",
    welcome_text: "",
    terms_text: "",
    post_login_url: "",
    enable_voucher: true,
    enable_otp: true,
    layout: "list" as PortalLayout,
    animation: "none" as PortalAnimation,
  });

  useEffect(() => {
    if (data) {
      setForm({
        theme: resolveThemeId(data.theme),
        primary_color: data.primary_color ?? "#0ea5e9",
        logo_url: data.logo_url ?? "",
        background_url: data.background_url ?? "",
        welcome_text: data.welcome_text ?? "",
        terms_text: data.terms_text ?? "",
        post_login_url: data.post_login_url ?? "",
        enable_voucher: data.enable_voucher ?? true,
        enable_otp: data.enable_otp ?? true,
        layout: resolveLayout((data as { layout?: unknown }).layout),
        animation: resolveAnimation((data as { animation?: unknown }).animation),
      });
    }
  }, [data]);

  const save = useMutation({
    mutationFn: async (nextForm?: typeof form) => {
      if (!tenantId) throw new Error("No tenant");
      const values = nextForm ?? form;
      const redirectInput = values.post_login_url.trim();
      const postLoginUrl = redirectInput ? parseHotspotDestinationUrl(redirectInput) : null;
      if (redirectInput && !postLoginUrl)
        throw new Error("Enter a valid http or https destination URL.");
      const { layout, animation, ...rest } = values;
      // Leave the new columns out at their defaults, so saving works before the migration runs.
      const options: { layout?: PortalLayout; animation?: PortalAnimation } =
        (data && "layout" in data) || layout !== "list" || animation !== "none"
          ? { layout, animation }
          : {};
      const payload = { tenant_id: tenantId, ...rest, ...options, post_login_url: postLoginUrl };
      if (data?.id) {
        const { error } = await supabase.from("captive_portals").update(payload).eq("id", data.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("captive_portals").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success("Captive portal design & branding saved");
      qc.invalidateQueries({ queryKey: ["captive-portal"] });
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const brand = normalizeHex(form.primary_color);

  function applyPortalStyle(preset: (typeof PORTAL_STYLE_PRESETS)[0]) {
    const nextForm = {
      ...form,
      theme: preset.theme,
      primary_color: preset.color,
      background_url: "",
      welcome_text: preset.welcome,
    };
    setForm(nextForm);
    save.mutate(nextForm);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Captive Portal Studio"
        description="Choose a year-round design, customize your branding, or optionally apply a seasonal style."
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="space-y-6">
          {/* Quick-start looks */}
          <section className="rounded-2xl border bg-card p-5 shadow-xs">
            <div className="mb-1 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <h2 className="text-base font-semibold">Quick start</h2>
            </div>
            <p className="mb-4 text-xs text-muted-foreground">
              One tap sets a design, a brand colour and a welcome line, and saves it. You can still
              change anything below.
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {PORTAL_STYLE_PRESETS.map((preset) => {
                const active = form.theme === preset.theme && brand === preset.color;
                return (
                  <button
                    key={preset.name}
                    type="button"
                    disabled={portalLoading || save.isPending}
                    onClick={() => applyPortalStyle(preset)}
                    aria-pressed={active}
                    className={`group flex items-center gap-3 rounded-xl border p-2.5 text-left transition-all hover:border-primary/50 hover:bg-muted/40 disabled:opacity-60 ${
                      active ? "border-primary bg-primary/5 ring-1 ring-primary" : ""
                    }`}
                  >
                    <span
                      aria-hidden
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white shadow-sm ring-2 ring-white dark:ring-slate-900"
                      style={{ backgroundColor: preset.color }}
                    >
                      {active ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Wand2 className="h-4 w-4 opacity-90" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">
                        {preset.name}
                      </span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {PORTAL_THEMES[preset.theme].name} design
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Theme Picker */}
          <section className="rounded-xl border bg-card p-6 shadow-xs">
            <h2 className="font-semibold text-base">Choose a design</h2>
            <p className="mb-4 mt-1 text-xs text-muted-foreground">
              Every thumbnail is the real portal, shown in your brand colour. Each design changes
              the header, plan cards, buttons and feel.
            </p>
            <ThemePicker
              value={form.theme}
              onChange={(theme) => setForm({ ...form, theme })}
              brand={brand}
              name={tenant?.name}
            />
          </section>

          {/* Image Uploads & Branding */}
          <section className="space-y-6 rounded-xl border bg-card p-6 shadow-xs">
            <div>
              <h2 className="font-semibold text-base">ISP Branding & Image Uploads</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Upload your company logo and background wallpaper. Images are optimized and loaded
                directly onto the captive portal.
              </p>
            </div>

            {/* Logo Uploader */}
            <ImageUploader
              label="Company Logo"
              description="Appears in the header of the captive portal. Square or transparent PNG is recommended."
              value={form.logo_url}
              onChange={(val) => setForm({ ...form, logo_url: val })}
              aspectRatio="square"
              maxDimension={512}
              placeholder="https://example.com/logo.png"
              tenantId={tenantId}
            />

            {/* Background Uploader */}
            <ImageUploader
              label="Background Wallpaper / Hero Banner"
              description="Used in Venue, Tropical, Safari, and Custom Studio themes. Upload high-definition photos or festive artwork."
              value={form.background_url}
              onChange={(val) => setForm({ ...form, background_url: val })}
              aspectRatio="landscape"
              maxDimension={1600}
              placeholder="https://example.com/wallpaper.jpg"
              tenantId={tenantId}
            />

            <div className="space-y-2">
              <Label className="text-sm font-medium">Or pick a ready-made picture</Label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {BACKGROUNDS.map(([file, name]) => {
                  const url = `/portal-backgrounds/${file}.jpg`;
                  const selected = form.background_url.replace("#live", "") === url;
                  return (
                    <button
                      key={file}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setForm({
                          ...form,
                          background_url: form.background_url.endsWith("#live")
                            ? `${url}#live`
                            : url,
                        })
                      }
                      className={`overflow-hidden rounded-lg border-2 text-left ${selected ? "border-primary" : "border-border"}`}
                    >
                      <img
                        src={url}
                        alt=""
                        loading="lazy"
                        className="aspect-video w-full object-cover"
                      />
                      <span className="block px-2 py-1 text-xs">{name}</span>
                    </button>
                  );
                })}
              </div>
              {form.background_url.startsWith("/portal-backgrounds/") && (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.background_url.endsWith("#live")}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        background_url:
                          form.background_url.replace("#live", "") +
                          (e.target.checked ? "#live" : ""),
                      })
                    }
                  />
                  Animate with floating lights
                </label>
              )}
            </div>

            {/* Brand Color & Presets */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Brand Accent Colour</Label>
              {PORTAL_THEMES[form.theme].ownPalette && (
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  {PORTAL_THEMES[form.theme].name} uses its own seasonal colours, so this colour
                  shows on your other designs.
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {CURATED_PALETTES.map((p) => (
                  <button
                    key={p.color}
                    type="button"
                    onClick={() => setForm({ ...form, primary_color: p.color })}
                    className={`h-7 w-7 rounded-full border-2 flex items-center justify-center transition-all ${
                      brand === p.color
                        ? "border-foreground scale-110 shadow-xs"
                        : "border-transparent hover:scale-105"
                    }`}
                    style={{ backgroundColor: p.color }}
                    title={p.name}
                  >
                    {brand === p.color && <Check className="h-3.5 w-3.5 text-white drop-shadow" />}
                  </button>
                ))}
                <div className="flex items-center gap-2 ml-2">
                  <Input
                    type="color"
                    value={brand}
                    onChange={(e) => setForm({ ...form, primary_color: e.target.value })}
                    className="h-8 w-12 p-0.5 rounded cursor-pointer"
                  />
                  <span className="font-mono text-xs text-muted-foreground uppercase">{brand}</span>
                </div>
              </div>
            </div>

            {/* Text Inputs */}
            <div className="space-y-4 pt-2 border-t">
              <div>
                <Label htmlFor="pc-welcome" className="text-xs">
                  Welcome Greeting
                </Label>
                <Textarea
                  id="pc-welcome"
                  rows={2}
                  value={form.welcome_text}
                  onChange={(e) => setForm({ ...form, welcome_text: e.target.value })}
                  placeholder="Welcome to HighSpeed Wi-Fi. Choose a plan to connect."
                  className="mt-1 text-xs"
                />
              </div>

              <div>
                <Label htmlFor="pc-terms" className="text-xs">
                  Terms &amp; Conditions / Acceptable Use Policy
                </Label>
                <Textarea
                  id="pc-terms"
                  rows={3}
                  value={form.terms_text}
                  onChange={(e) => setForm({ ...form, terms_text: e.target.value })}
                  placeholder="Fair use policy applies. Commercial spamming and unauthorized peer-to-peer distribution is prohibited."
                  className="mt-1 text-xs"
                />
              </div>

              <div>
                <Label htmlFor="pc-post-login-url" className="text-xs">
                  After-connection destination URL
                </Label>
                <Input
                  id="pc-post-login-url"
                  type="url"
                  maxLength={2048}
                  value={form.post_login_url}
                  onChange={(e) => setForm({ ...form, post_login_url: e.target.value })}
                  placeholder="https://your-system.example"
                  className="mt-1 text-xs"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  After login, send customers here. Leave blank to return them to the page they
                  originally opened.
                </p>
              </div>

              <div className="flex items-center gap-6 pt-2">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <Switch
                    checked={form.enable_voucher}
                    onCheckedChange={(v) => setForm({ ...form, enable_voucher: v })}
                  />
                  Voucher Login Method
                </label>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <Switch
                    checked={form.enable_otp}
                    onCheckedChange={(v) => setForm({ ...form, enable_otp: v })}
                  />
                  Phone Number OTP
                </label>
              </div>
            </div>

            {(
              [
                ["layout", "Plan layout", PORTAL_LAYOUTS],
                ["animation", "Animation", PORTAL_ANIMATIONS],
              ] as const
            ).map(([key, label, options]) => (
              <div key={key} className="space-y-2">
                <Label>{label}</Label>
                <div className="flex flex-wrap gap-2">
                  {options.map(([id, name]) => (
                    <Button
                      key={id}
                      type="button"
                      size="sm"
                      variant={form[key] === id ? "default" : "outline"}
                      aria-pressed={form[key] === id}
                      onClick={() => setForm((f) => ({ ...f, [key]: id }))}
                    >
                      {name}
                    </Button>
                  ))}
                </div>
              </div>
            ))}

            <Button
              onClick={() => save.mutate()}
              disabled={save.isPending}
              className="w-full sm:w-auto"
            >
              {save.isPending ? "Saving changes…" : "Save Portal Branding"}
            </Button>
          </section>
        </div>

        {/* Live Mobile Device Preview */}
        <aside className="xl:sticky xl:top-6 xl:self-start">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-semibold">Live Phone Preview</p>
            <Badge variant="outline" className="text-[10px] capitalize">
              {form.theme} theme
            </Badge>
          </div>
          <div className="mx-auto w-[24rem] max-w-full overflow-hidden rounded-[2.5rem] border-[8px] border-zinc-800 bg-background shadow-xl relative">
            <div className="h-6 w-32 bg-zinc-800 rounded-b-xl mx-auto absolute top-0 left-1/2 -translate-x-1/2 z-20" />
            <div className="h-[36rem] overflow-y-auto">
              <PortalPreview
                themeId={form.theme}
                brand={brand}
                name={tenant?.name ?? "Your Wi-Fi Network"}
                logoUrl={form.logo_url}
                backgroundUrl={form.background_url}
                welcomeText={form.welcome_text}
                layout={form.layout}
                animation={form.animation}
                plans={plans}
                voucherDisabled={form.enable_voucher === false}
              />
            </div>
          </div>
          <p className="mt-2 text-center text-xs text-muted-foreground">
            Interactive phone preview. Test tabs and buttons directly.
          </p>
        </aside>
      </div>
    </div>
  );
}
