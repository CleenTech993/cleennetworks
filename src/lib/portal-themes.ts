// Captive-portal themes. Pure functions (no env / DB / DOM access) so they are unit-testable.
//
// A theme is a set of CSS-variable overrides applied to one wrapper element. Every shadcn
// component inside (buttons, inputs, tabs, cards) already reads those variables, so the whole
// portal re-skins without touching the components. Layout differences (header, plan list) are
// chosen by the `header` / `plan` fields below.
//
// Rules every theme follows, because the portal is opened on phones, often on a weak link and
// before the device has internet access (only the portal's own host is reachable):
//   - no web fonts beyond the two the app already bundles, plus system stacks;
//   - images are optional and never required for the page to make sense.

export const PORTAL_THEME_IDS = [
  "classic",
  "corporate",
  "neon",
  "cafe",
  "midnight",
  "ticket",
  "block",
  "venue",
  "lite",
  "festive",
  "celebration",
  "tropical",
  "ramadan",
  "safari",
  "custom",
] as const;
export type PortalThemeId = (typeof PORTAL_THEME_IDS)[number];
export const DEFAULT_PORTAL_THEME: PortalThemeId = "classic";

export type HeaderKind = "centered" | "left" | "block" | "photo" | "plain";
export type PlanKind = "card" | "bars" | "ticket" | "block" | "leader";
/** Decorative, image-free artwork drawn with CSS behind the header (nothing to download). */
export type HeroMotif =
  | "none"
  | "blobs"
  | "grid"
  | "stars"
  | "dust"
  | "snow"
  | "sparkle"
  | "sun"
  | "crescent"
  | "savanna";

export interface PortalThemeDef {
  id: PortalThemeId;
  name: string;
  tagline: string;
  bestFor: string;
  dark: boolean;
  header: HeaderKind;
  plan: PlanKind;
  /** Content sits on a rounded sheet that overlaps the header photo. */
  sheet: boolean;
  /** Uses the ISP's logo / background image. When false the theme loads no images at all. */
  usesImages: boolean;
  /** CSS-only artwork behind the header. */
  motif: HeroMotif;
  /** Seasonal themes ship their own palette instead of using the ISP's brand colour. */
  ownPalette?: boolean;
}

export const PORTAL_THEMES: Record<PortalThemeId, PortalThemeDef> = {
  classic: {
    id: "classic",
    name: "Classic",
    dark: false,
    header: "centered",
    plan: "card",
    sheet: false,
    usesImages: true,
    motif: "blobs",
    tagline: "Clean and friendly, with soft highlights in your brand colour.",
    bestFor: "Any business. A safe, modern default.",
  },
  corporate: {
    id: "corporate",
    name: "Professional",
    dark: false,
    header: "left",
    plan: "card",
    sheet: false,
    usesImages: true,
    motif: "none",
    tagline: "A confident brand banner over crisp white cards.",
    bestFor: "Offices, apartments, business parks and managed Wi-Fi.",
  },
  neon: {
    id: "neon",
    name: "Neon Network",
    dark: true,
    header: "left",
    plan: "bars",
    sheet: false,
    usesImages: true,
    motif: "grid",
    tagline: "Deep-night interface with glowing network accents.",
    bestFor: "Gaming cafés, tech hubs and late-night venues.",
  },
  cafe: {
    id: "cafe",
    name: "Cafe & Co-working",
    dark: false,
    header: "centered",
    plan: "ticket",
    sheet: false,
    usesImages: true,
    motif: "dust",
    tagline: "Warm cream, serif headings and friendly voucher cards.",
    bestFor: "Cafés, co-working spaces and guest networks.",
  },
  midnight: {
    id: "midnight",
    name: "Midnight",
    dark: true,
    header: "left",
    plan: "bars",
    sheet: false,
    usesImages: true,
    motif: "stars",
    tagline: "Calm and elegant after dark, with signal bars for each plan's speed.",
    bestFor: "Bars, lounges and hotels used in the evening.",
  },
  ticket: {
    id: "ticket",
    name: "Ticket",
    dark: false,
    header: "centered",
    plan: "ticket",
    sheet: false,
    usesImages: true,
    motif: "blobs",
    tagline: "Plans look like tear-off prepaid vouchers in your brand colour.",
    bestFor: "Kiosks and shops that sell printed vouchers.",
  },
  block: {
    id: "block",
    name: "Block",
    dark: false,
    header: "block",
    plan: "block",
    sheet: false,
    usesImages: true,
    motif: "none",
    tagline: "Flat, bold colour with chunky outlines.",
    bestFor: "Students, cyber cafés and youth-focused networks.",
  },
  venue: {
    id: "venue",
    name: "Venue",
    dark: false,
    header: "photo",
    plan: "card",
    sheet: true,
    usesImages: true,
    motif: "none",
    tagline: "A full-width photo hero with the plans resting on a soft sheet.",
    bestFor: "Hotels, restaurants and estates. Add a background photo.",
  },
  lite: {
    id: "lite",
    name: "Lite",
    dark: false,
    header: "plain",
    plan: "leader",
    sheet: false,
    usesImages: false,
    motif: "none",
    tagline: "Text-first and very light. No images, system fonts, loads fast.",
    bestFor: "Slow connections and older phones.",
  },
  festive: {
    id: "festive",
    name: "Festive Holiday",
    dark: true,
    header: "centered",
    plan: "card",
    sheet: false,
    usesImages: true,
    motif: "snow",
    ownPalette: true,
    tagline: "Ruby red and gold with a gentle snowfall.",
    bestFor: "Christmas, December holidays and winter celebrations.",
  },
  celebration: {
    id: "celebration",
    name: "New Year & Gala",
    dark: true,
    header: "centered",
    plan: "ticket",
    sheet: false,
    usesImages: true,
    motif: "sparkle",
    ownPalette: true,
    tagline: "Black-tie night with champagne gold.",
    bestFor: "New Year parties, luxury venues and festive events.",
  },
  tropical: {
    id: "tropical",
    name: "Tropical Summer",
    dark: false,
    header: "photo",
    plan: "card",
    sheet: true,
    usesImages: true,
    motif: "sun",
    ownPalette: true,
    tagline: "Turquoise lagoon and a warm coral sun.",
    bestFor: "Beach resorts, summer getaways, hotels and pools.",
  },
  ramadan: {
    id: "ramadan",
    name: "Ramadan & Eid",
    dark: true,
    header: "centered",
    plan: "card",
    sheet: false,
    usesImages: true,
    motif: "crescent",
    ownPalette: true,
    tagline: "Deep emerald night with a golden crescent.",
    bestFor: "Ramadan nights, Eid celebrations and community venues.",
  },
  safari: {
    id: "safari",
    name: "Savannah Safari",
    dark: false,
    header: "photo",
    plan: "bars",
    sheet: true,
    usesImages: true,
    motif: "savanna",
    ownPalette: true,
    tagline: "Terracotta, acacia and a Kenyan sunset.",
    bestFor: "Safari lodges, eco-camps, parks and rustic venues.",
  },
  custom: {
    id: "custom",
    name: "Custom Studio",
    dark: false,
    header: "centered",
    plan: "card",
    sheet: false,
    usesImages: true,
    motif: "blobs",
    tagline: "Your own wallpaper, logo and colours on a clean canvas.",
    bestFor: "ISPs uploading their own design, wallpaper or branding.",
  },
};

export const SEASONAL_PORTAL_IMAGES = {
  festive: "https://images.unsplash.com/photo-1543257580-7269da773bf5?fit=crop&w=1600&q=80&fm=jpg",
  "new-year":
    "https://images.unsplash.com/photo-1531306728370-e2ebd9d7bb99?fit=crop&w=1600&q=80&fm=jpg",
  tropical:
    "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?fit=crop&w=1600&q=80&fm=jpg",
  ramadan:
    "https://images.unsplash.com/photo-1519817650390-64a93db51149?fit=crop&w=1600&q=80&fm=jpg",
  safari:
    "https://images.unsplash.com/photo-1516426122078-c23e76319801?fit=crop&w=1600&q=80&fm=jpg",
} as const;

export const PORTAL_THEME_LIST: PortalThemeDef[] = PORTAL_THEME_IDS.map((id) => PORTAL_THEMES[id]);

/** Unknown / missing / tampered values fall back to the default theme. */
export function resolveThemeId(value: unknown): PortalThemeId {
  return typeof value === "string" && (PORTAL_THEME_IDS as readonly string[]).includes(value)
    ? (value as PortalThemeId)
    : DEFAULT_PORTAL_THEME;
}

// ---------------------------------------------------------------------------
// Colour maths
// ---------------------------------------------------------------------------

export const DEFAULT_BRAND = "#0ea5e9";
const DARK_TEXT = "#0f141a";
const WHITE = "#ffffff";

/** "#abc" / "abc" / "#AABBCC" -> "#aabbcc". Anything else -> fallback. Always safe to embed in CSS. */
export function normalizeHex(
  input: string | null | undefined,
  fallback: string = DEFAULT_BRAND,
): string {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((input ?? "").trim());
  if (!m) return fallback;
  let h = m[1]!.toLowerCase();
  if (h.length === 3)
    h = h
      .split("")
      .map((c) => c + c)
      .join("");
  return `#${h}`;
}

function toRgb(hex: string): [number, number, number] {
  const h = normalizeHex(hex).slice(1);
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function toHex([r, g, b]: [number, number, number]): string {
  const c = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** Blend: t=0 gives `a`, t=1 gives `b`. */
export function mix(a: string, b: string, t: number): string {
  const [ar, ag, ab] = toRgb(a);
  const [br, bg, bb] = toRgb(b);
  return toHex([ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t]);
}

function channel(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG contrast ratio, 1 (none) to 21 (black on white). */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * Text colour for use ON `bg`: whichever of white / near-black contrasts more. `whiteMin` forces
 * white when white's contrast is at least that value (Classic uses it so the default blue keeps
 * the white text portals always had).
 */
export function readableOn(bg: string, whiteMin?: number): string {
  const cw = contrastRatio(bg, WHITE);
  if (whiteMin !== undefined && cw >= whiteMin) return WHITE;
  return cw >= contrastRatio(bg, DARK_TEXT) ? WHITE : DARK_TEXT;
}

function toHsl(hex: string): [number, number, number] {
  const [r8, g8, b8] = toRgb(hex);
  const r = r8 / 255,
    g = g8 / 255,
    b = b8 / 255;
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h =
    max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

function fromHsl(h: number, s: number, l: number): string {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return toHex([f(0) * 255, f(8) * 255, f(4) * 255]);
}

/** Hue in degrees (0-360). */
export function hueOf(hex: string): number {
  return toHsl(hex)[0];
}

/**
 * Makes `color` lighter or darker (towards whichever end contrasts with `against`) until it
 * reaches `min`, keeping its hue and saturation so a navy brand on a dark surface becomes a
 * brighter blue rather than a grey. Returns it unchanged when it already has enough contrast.
 */
export function ensureContrast(color: string, against: string, min: number): string {
  const c = normalizeHex(color);
  if (contrastRatio(c, against) >= min) return c;
  const [h, s, l] = toHsl(c);
  const lighter = luminance(against) < 0.5;
  for (let step = 1; step <= 50; step++) {
    const nl = lighter ? Math.min(0.97, l + step * 0.02) : Math.max(0.03, l - step * 0.02);
    const candidate = fromHsl(h, s, nl);
    if (contrastRatio(candidate, against) >= min) return candidate;
  }
  return lighter ? "#ffffff" : "#000000";
}

/** Only http(s) image URLs are ever rendered. */
export function safeImageUrl(url: string | null | undefined): string | null {
  const u = (url ?? "").trim();
  if (
    /^\/api\/public\/portal-image\?path=[0-9a-f-]{36}%2F[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/i.test(u)
  )
    return u;
  if (/^\/api\/public\/portal-image\?preset=(?:festive|new-year|tropical|ramadan|safari)$/i.test(u))
    return u;
  // Ready-made pictures shipped with the app (public/portal-backgrounds).
  if (/^\/portal-backgrounds\/[a-z-]+\.jpg(#live)?$/.test(u)) return u;
  if (/^https?:\/\/[^\s"'<>()]+$/i.test(u)) return u;
  if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(u)) return u;
  return null;
}

export function portalImageUrl(
  url: string | null | undefined,
  supabaseUrl: string | undefined,
): string | null {
  const safeUrl = safeImageUrl(url);
  if (!safeUrl || safeUrl.startsWith("data:") || safeUrl.startsWith("/")) return safeUrl;

  try {
    const image = new URL(safeUrl);
    const seasonalImage =
      image.origin === "https://images.unsplash.com"
        ? Object.entries(SEASONAL_PORTAL_IMAGES).find(
            ([, imageUrl]) => new URL(imageUrl).pathname === image.pathname,
          )
        : undefined;
    if (seasonalImage)
      return `/api/public/portal-image?preset=${encodeURIComponent(seasonalImage[0])}`;
    if (!supabaseUrl) return safeUrl;

    const storageOrigin = new URL(supabaseUrl).origin;
    const storagePrefix = "/storage/v1/object/public/portal-assets/";
    if (image.origin !== storageOrigin || !image.pathname.startsWith(storagePrefix)) return safeUrl;

    const path = decodeURIComponent(image.pathname.slice(storagePrefix.length));
    if (!/^[0-9a-f-]{36}\/[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/i.test(path)) return safeUrl;
    return `/api/public/portal-image?path=${encodeURIComponent(path)}`;
  } catch {
    return safeUrl;
  }
}

/** 0 (unknown) to 4 bars for a plan's download speed. */
export function speedBars(kbps: number | null | undefined): 0 | 1 | 2 | 3 | 4 {
  if (!kbps || kbps <= 0) return 0;
  if (kbps <= 2000) return 1;
  if (kbps <= 5000) return 2;
  if (kbps <= 10000) return 3;
  return 4;
}

// ---------------------------------------------------------------------------
// Theme variables
// ---------------------------------------------------------------------------

const SYSTEM_SANS =
  'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const SYSTEM_SERIF = 'ui-serif, Georgia, Cambria, "Times New Roman", serif';
const SYSTEM_MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
const HERO_INK = "#06101c";

// Fixed palettes. Text pairs were chosen (and are tested) to meet WCAG AA, 4.5:1.
const MIDNIGHT = {
  page: "#0a1220",
  card: "#111c2f",
  fg: "#e7eef7",
  muted: "#172740",
  mutedFg: "#9db0c8",
  border: "#223553",
  input: "#2a4063",
};
const NEON = {
  page: "#060a13",
  card: "#0d1524",
  fg: "#e8eef8",
  muted: "#142036",
  mutedFg: "#9fb2cc",
  border: "#1e2d47",
  input: "#24385a",
};
const BLOCK_INK = "#1a1a1a";
const VENUE = {
  page: "#f5f6f8",
  card: "#ffffff",
  fg: "#121722",
  muted: "#eceef2",
  mutedFg: "#566170",
  border: "#dfe3e8",
};
const LITE = {
  page: "#ffffff",
  fg: "#1a1a1a",
  muted: "#f1f1f1",
  mutedFg: "#444444",
  border: "#1a1a1a",
};

/**
 * A fill that carries white text at AA contrast. Light brand colours (yellow, white, lime) keep
 * their own colour and get dark text instead; everything else is deepened just enough, so a sky
 * blue brand becomes a slightly deeper blue rather than a button with hard-to-read white text.
 */
function solidFill(brand: string): string {
  return luminance(brand) >= 0.4 ? brand : ensureContrast(brand, WHITE, 4.5);
}

function accentVars(
  fill: string,
  opts: { base?: string; dark?: boolean; accent2?: string } = {},
): Record<string, string> {
  const on = readableOn(fill);
  const base = opts.base ?? (opts.dark ? "#111111" : WHITE);
  return {
    "--primary": fill,
    "--primary-foreground": on,
    "--ring": fill,
    "--pt-accent": fill,
    "--pt-on-accent": on,
    // A wash of the accent, used behind selected plans, chips and the active tab.
    "--pt-accent-soft": mix(fill, base, opts.dark ? 0.88 : 0.9),
    // A deeper (or, on dark themes, brighter) shade for text and gradients.
    "--pt-accent-deep": opts.dark ? mix(fill, WHITE, 0.18) : mix(fill, "#000000", 0.28),
    // A second decorative colour (stars, sun, gold trim).
    "--pt-accent-2": opts.accent2 ?? mix(fill, WHITE, 0.4),
  };
}

/** Header gradient, always dark enough for white text whatever the brand colour is. */
function heroVars(from: string, to: string, glow: string): Record<string, string> {
  return {
    "--pt-hero-from": from,
    "--pt-hero-to": to,
    "--pt-hero-glow": glow,
    "--pt-on-hero": WHITE,
  };
}
function heroFromBrand(fill: string): Record<string, string> {
  // Bright brands (yellow, white, lime) would turn a darkened band muddy, so the band stays a deep
  // navy with only a hint of the brand colour, which still glows through the artwork.
  if (luminance(fill) >= 0.3)
    return heroVars(mix("#0b1324", fill, 0.06), mix("#0b1324", fill, 0.24), fill);
  return heroVars(mix(fill, HERO_INK, 0.82), mix(fill, HERO_INK, 0.58), mix(fill, WHITE, 0.35));
}

/** Maps for the shadcn variables a theme overrides. */
function surface(v: {
  page: string;
  fg: string;
  card: string;
  cardFg?: string;
  muted: string;
  mutedFg: string;
  border: string;
  input?: string;
}): Record<string, string> {
  return {
    "--background": v.page,
    "--foreground": v.fg,
    "--card": v.card,
    "--card-foreground": v.cardFg ?? v.fg,
    "--popover": v.card,
    "--popover-foreground": v.cardFg ?? v.fg,
    "--secondary": v.muted,
    "--secondary-foreground": v.fg,
    "--muted": v.muted,
    "--muted-foreground": v.mutedFg,
    "--accent": v.muted,
    "--accent-foreground": v.fg,
    "--border": v.border,
    "--input": v.input ?? v.border,
  };
}

/**
 * CSS custom properties to set on the portal wrapper for `id`, derived from the ISP's brand
 * colour. Values only ever come from validated hex colours and constants, never raw input.
 */
export function themeVars(
  id: PortalThemeId,
  brandInput: string | null | undefined,
): Record<string, string> {
  const brand = normalizeHex(brandInput);

  switch (id) {
    case "classic": {
      const fill = solidFill(brand);
      const page = mix(brand, WHITE, 0.96);
      return {
        ...surface({
          page,
          fg: "#0f172a",
          card: WHITE,
          muted: mix(brand, WHITE, 0.92),
          mutedFg: "#475569",
          border: mix(brand, "#dfe5ee", 0.92),
        }),
        ...accentVars(fill, { base: page }),
        ...heroFromBrand(fill),
        "--radius": "1rem",
        "--pt-font-head": "var(--font-display)",
      };
    }
    case "corporate": {
      const fill = solidFill(brand);
      return {
        ...surface({
          page: "#f3f5f9",
          fg: "#0b1324",
          card: WHITE,
          muted: "#e9eef5",
          mutedFg: "#46546a",
          border: "#d8dfea",
        }),
        ...accentVars(fill, { base: "#f3f5f9" }),
        ...heroFromBrand(fill),
        "--radius": "0.75rem",
        "--pt-font-head": "var(--font-display)",
      };
    }
    case "neon": {
      const fill = ensureContrast(brand, NEON.card, 4.5);
      return {
        ...surface(NEON),
        ...accentVars(fill, { base: NEON.card, dark: true }),
        ...heroFromBrand(fill),
        "--radius": "0.875rem",
        "--pt-font-head": "var(--font-display)",
      };
    }
    case "cafe": {
      const fill = solidFill(brand);
      return {
        ...surface({
          page: "#faf5ee",
          fg: "#2b2118",
          card: "#fffdf9",
          muted: "#f1e7d8",
          mutedFg: "#66553f",
          border: "#eadcc8",
        }),
        ...accentVars(fill, { base: "#faf5ee", accent2: "#d9a441" }),
        ...heroVars("#4a3321", "#8a5a34", "#f4c983"),
        "--radius": "1.25rem",
        "--pt-font-head": SYSTEM_SERIF,
      };
    }
    case "midnight": {
      const fill = ensureContrast(brand, MIDNIGHT.card, 3);
      return {
        ...surface(MIDNIGHT),
        ...accentVars(fill, { base: MIDNIGHT.card, dark: true }),
        ...heroFromBrand(fill),
        "--radius": "1rem",
        "--pt-font-head": "var(--font-display)",
      };
    }
    case "ticket": {
      const page = mix(brand, WHITE, 0.92);
      const fill = solidFill(brand);
      return {
        ...surface({
          page,
          fg: "#1b2430",
          card: WHITE,
          muted: mix(brand, WHITE, 0.86),
          mutedFg: "#475160",
          border: mix(brand, WHITE, 0.74),
        }),
        ...accentVars(fill, { base: page }),
        ...heroFromBrand(fill),
        "--radius": "1rem",
        "--pt-font-head": "var(--font-display)",
        "--pt-font-mono": SYSTEM_MONO,
      };
    }
    case "block": {
      const page = mix(brand, WHITE, 0.9);
      return {
        ...surface({
          page,
          fg: BLOCK_INK,
          card: WHITE,
          muted: mix(brand, WHITE, 0.8),
          mutedFg: "#40444c",
          border: BLOCK_INK,
        }),
        ...accentVars(brand, { base: page }),
        ...heroFromBrand(brand),
        "--radius": "0.25rem",
        "--pt-ink": BLOCK_INK,
        "--pt-font-head": "var(--font-display)",
      };
    }
    case "venue": {
      const fill = solidFill(brand);
      return {
        ...surface(VENUE),
        ...accentVars(fill, { base: VENUE.page }),
        ...heroFromBrand(fill),
        "--radius": "1.125rem",
        "--pt-font-head": "var(--font-display)",
      };
    }
    case "lite":
      return {
        ...surface({
          page: LITE.page,
          fg: LITE.fg,
          card: LITE.page,
          muted: LITE.muted,
          mutedFg: LITE.mutedFg,
          border: LITE.border,
        }),
        ...accentVars(solidFill(brand), { base: LITE.page }),
        ...heroFromBrand(solidFill(brand)),
        "--radius": "0px",
        "--pt-font-body": SYSTEM_SANS,
        "--pt-font-head": SYSTEM_SANS,
        "--pt-font-mono": SYSTEM_MONO,
      };
    case "festive": {
      return {
        ...surface({
          page: "#16070d",
          fg: "#fff4f5",
          card: "#230c16",
          muted: "#34121f",
          mutedFg: "#f2c4cc",
          border: "#4a1a2b",
        }),
        ...accentVars("#e11d48", { base: "#230c16", dark: true, accent2: "#f5c451" }),
        ...heroVars("#2a0712", "#8f1235", "#f5c451"),
        "--radius": "1.125rem",
        "--pt-font-head": "var(--font-display)",
      };
    }
    case "celebration": {
      return {
        ...surface({
          page: "#07070a",
          fg: "#f8f5ee",
          card: "#121216",
          muted: "#1c1c22",
          mutedFg: "#c9c9d3",
          border: "#2e2a20",
        }),
        ...accentVars("#d6ad55", { base: "#121216", dark: true, accent2: "#f4e4b0" }),
        ...heroVars("#0a0a0d", "#2a2413", "#f4e4b0"),
        "--radius": "0.875rem",
        "--pt-font-head": SYSTEM_SERIF,
        "--pt-font-mono": SYSTEM_MONO,
      };
    }
    case "tropical": {
      return {
        ...surface({
          page: "#eefaf7",
          fg: "#0b3a3f",
          card: WHITE,
          muted: "#d9f3ee",
          mutedFg: "#1f6a70",
          border: "#bfe6df",
        }),
        ...accentVars("#0b7f8c", { base: "#eefaf7", accent2: "#ff6b57" }),
        ...heroVars("#084f5e", "#0b7a87", "#ffd166"),
        "--radius": "1.25rem",
        "--pt-font-head": "var(--font-display)",
      };
    }
    case "ramadan": {
      return {
        ...surface({
          page: "#03201a",
          fg: "#effcf5",
          card: "#073226",
          muted: "#0b4433",
          mutedFg: "#b7ecd2",
          border: "#11604a",
        }),
        ...accentVars("#e0b54a", { base: "#073226", dark: true, accent2: "#9be7c4" }),
        ...heroVars("#021a15", "#0a5a44", "#f3dc9a"),
        "--radius": "1.125rem",
        "--pt-font-head": SYSTEM_SERIF,
      };
    }
    case "safari": {
      return {
        ...surface({
          page: "#fbf5ec",
          fg: "#3a1d0f",
          card: "#fffdf9",
          muted: "#f4e6d2",
          mutedFg: "#7a4a2a",
          border: "#ecd6b8",
        }),
        ...accentVars("#b4491f", { base: "#fbf5ec", accent2: "#e9a23b" }),
        ...heroVars("#4a1d0c", "#b84f17", "#ffd08a"),
        "--radius": "1rem",
        "--pt-font-head": "var(--font-display)",
      };
    }
    case "custom":
    default: {
      const fill = solidFill(brand);
      const page = mix(brand, WHITE, 0.96);
      return {
        ...surface({
          page,
          fg: "#0f172a",
          card: WHITE,
          muted: mix(brand, WHITE, 0.92),
          mutedFg: "#475569",
          border: mix(brand, "#dfe5ee", 0.92),
        }),
        ...accentVars(fill, { base: page }),
        ...heroFromBrand(fill),
        "--radius": "1rem",
        "--pt-font-head": "var(--font-display)",
      };
    }
  }
}

/** The fill colour children should use for buttons / highlights under this theme. */
export function portalAccent(id: PortalThemeId, brandInput: string | null | undefined): string {
  return themeVars(id, brandInput)["--pt-accent"]!;
}

// ---------------------------------------------------------------------------
// Plan helpers
// ---------------------------------------------------------------------------

const UNIT_MINUTES: Record<string, number> = {
  minute: 1,
  hour: 60,
  day: 1440,
  week: 10080,
  month: 43200,
};

/** Length of a plan in minutes, or 0 when unknown. */
export function planMinutes(
  value: number | null | undefined,
  unit: string | null | undefined,
): number {
  if (!value || !unit) return 0;
  const per = UNIT_MINUTES[unit.trim().toLowerCase().replace(/s$/, "")];
  return per ? value * per : 0;
}

/**
 * The plan with clearly the lowest price per minute, so the portal can mark it "Best value".
 * Only when there are at least three plans and the winner beats the runner-up by 5% or more.
 */
export function bestValuePlanId(
  plans: {
    id: string;
    price: number | string;
    duration_value: number | null;
    duration_unit: string | null;
  }[],
): string | null {
  if (plans.length < 3) return null;
  const rates = plans
    .map((p) => {
      const minutes = planMinutes(p.duration_value, p.duration_unit);
      const price = Number(p.price);
      return minutes > 0 && price > 0 ? { id: p.id, rate: price / minutes } : null;
    })
    .filter((r): r is { id: string; rate: number } => r !== null)
    .sort((a, b) => a.rate - b.rate);
  if (rates.length < 3) return null;
  return rates[1]!.rate >= rates[0]!.rate * 1.05 ? rates[0]!.id : null;
}
