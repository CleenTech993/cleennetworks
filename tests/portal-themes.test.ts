import { describe, expect, it } from "vitest";
import {
  PORTAL_THEME_IDS,
  PORTAL_THEMES,
  contrastRatio,
  bestValuePlanId,
  ensureContrast,
  hueOf,
  mix,
  normalizeHex,
  planMinutes,
  portalAccent,
  portalImageUrl,
  readableOn,
  resolveThemeId,
  safeImageUrl,
  speedBars,
  themeVars,
} from "../src/lib/portal-themes";
import { formatDuration } from "../src/lib/duration";

// Brand colours an ISP might pick: very light, very dark, mid-tone, saturated, and the default.
const BRANDS = [
  "#facc15",
  "#0a2540",
  "#808080",
  "#e11d48",
  "#0ea5e9",
  "#16a34a",
  "#ffffff",
  "#000000",
  "#ff7a00",
];

describe("resolveThemeId", () => {
  it("accepts known ids and falls back to classic for anything else", () => {
    for (const id of PORTAL_THEME_IDS) expect(resolveThemeId(id)).toBe(id);
    for (const v of [undefined, null, "", "unknown-theme", "CLASSIC", 5, "classic; x"])
      expect(resolveThemeId(v)).toBe("classic");
  });
});

describe("colour helpers", () => {
  it("normalizes hex and rejects anything that is not a colour", () => {
    expect(normalizeHex("#ABC")).toBe("#aabbcc");
    expect(normalizeHex("0EA5E9")).toBe("#0ea5e9");
    for (const bad of [
      "red",
      "#12",
      "#12345g",
      "url(x)",
      "#fff; background:url(//evil)",
      "",
      null,
      undefined,
    ]) {
      expect(normalizeHex(bad as string)).toBe("#0ea5e9");
    }
  });
  it("computes WCAG contrast", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 0);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
  });
  it("mixes colours", () => {
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(mix("#123456", "#ffffff", 0)).toBe("#123456");
  });
  it("picks readable text on any fill", () => {
    expect(readableOn("#ffffff")).not.toBe("#ffffff");
    expect(readableOn("#000000")).toBe("#ffffff");
    for (const b of BRANDS) expect(contrastRatio(b, readableOn(b))).toBeGreaterThanOrEqual(4.2);
  });
  it("ensureContrast lifts a dark brand on a dark surface and leaves good colours alone", () => {
    const lifted = ensureContrast("#0a2540", "#162636", 3);
    expect(contrastRatio(lifted, "#162636")).toBeGreaterThanOrEqual(3);
    expect(ensureContrast("#facc15", "#162636", 3)).toBe("#facc15");
  });
  it("lifts a dark brand without losing its hue", () => {
    const lifted = ensureContrast("#0a2540", "#162636", 3);
    expect(Math.abs(hueOf(lifted) - hueOf("#0a2540"))).toBeLessThan(8);
    expect(lifted).not.toBe("#ffffff");
  });
  it("only allows http(s) image urls", () => {
    expect(safeImageUrl("https://cdn.example.com/a.jpg")).toBe("https://cdn.example.com/a.jpg");
    expect(
      safeImageUrl("/api/public/portal-image?path=123e4567-e89b-12d3-a456-426614174000%2F123.jpg"),
    ).toBe("/api/public/portal-image?path=123e4567-e89b-12d3-a456-426614174000%2F123.jpg");
    expect(safeImageUrl("/api/public/portal-image?preset=festive")).toBe(
      "/api/public/portal-image?preset=festive",
    );
    for (const bad of [
      "javascript:alert(1)",
      "data:image/svg+xml;base64,AAA",
      'https://x.com/a.jpg"onerror="x',
      "//x.com/a.jpg",
      "/api/public/other-image?path=logo.png",
      "",
      null,
    ]) {
      expect(safeImageUrl(bad as string)).toBeNull();
    }
  });
  it("serves Supabase portal assets from the portal origin", () => {
    expect(
      portalImageUrl(
        "https://project.supabase.co/storage/v1/object/public/portal-assets/123e4567-e89b-12d3-a456-426614174000/123.jpg",
        "https://project.supabase.co",
      ),
    ).toBe("/api/public/portal-image?path=123e4567-e89b-12d3-a456-426614174000%2F123.jpg");
    expect(portalImageUrl("https://cdn.example.com/logo.png", "https://project.supabase.co")).toBe(
      "https://cdn.example.com/logo.png",
    );
    expect(
      portalImageUrl(
        "https://project.supabase.co/storage/v1/object/public/other-bucket/logo.png",
        "https://project.supabase.co",
      ),
    ).toBe("https://project.supabase.co/storage/v1/object/public/other-bucket/logo.png");
  });
  it("serves curated seasonal portal images from the portal origin", () => {
    expect(
      portalImageUrl(
        "https://images.unsplash.com/photo-1543257580-7269da773bf5?auto=format&fit=crop&w=1600&q=80",
        undefined,
      ),
    ).toBe("/api/public/portal-image?preset=festive");
  });
});

describe("themeVars", () => {
  it("only ever emits custom properties, and never echoes the brand input", () => {
    for (const id of PORTAL_THEME_IDS) {
      const vars = themeVars(id, "#fff; background:url(//evil.example/x)");
      for (const [k, v] of Object.entries(vars)) {
        expect(k.startsWith("--")).toBe(true);
        expect(v).not.toContain("evil");
        // Everything is a hex colour, a length, a var() reference, or a constant font stack.
        const ok =
          /^(#[0-9a-f]{6}|[\d.]+(rem|px)|var\(--[a-z-]+\))$/.test(v) || k.startsWith("--pt-font");
        expect(ok, `${id} ${k}: ${v}`).toBe(true);
      }
    }
  });
  it("the default blue keeps a readable white button, light brands switch to dark text", () => {
    const blue = themeVars("classic", "#0ea5e9");
    // The accent is deepened just enough that white text passes AA (no hard-to-read white on sky blue).
    expect(blue["--pt-on-accent"]).toBe("#ffffff");
    expect(contrastRatio("#ffffff", blue["--pt-accent"]!)).toBeGreaterThanOrEqual(4.5);
    // A very light brand colour keeps its colour and gets dark text instead.
    const yellow = themeVars("classic", "#facc15");
    expect(yellow["--pt-accent"]).toBe("#facc15");
    expect(yellow["--pt-on-accent"]).not.toBe("#ffffff");
  });
  it("seasonal themes ship their own palette and ignore the brand colour", () => {
    for (const id of PORTAL_THEME_IDS.filter((t) => PORTAL_THEMES[t].ownPalette)) {
      expect(themeVars(id, "#0ea5e9")).toEqual(themeVars(id, "#e11d48"));
    }
    expect(PORTAL_THEME_IDS.filter((t) => PORTAL_THEMES[t].ownPalette).sort()).toEqual([
      "celebration",
      "festive",
      "ramadan",
      "safari",
      "tropical",
    ]);
  });
  it("every theme defines the accent tints and hero colours the new design uses", () => {
    for (const id of PORTAL_THEME_IDS) {
      const v = themeVars(id, "#2563eb");
      for (const k of [
        "--pt-accent-soft",
        "--pt-accent-deep",
        "--pt-accent-2",
        "--pt-hero-from",
        "--pt-hero-to",
        "--pt-hero-glow",
        "--pt-on-hero",
      ])
        expect(v[k], `${id} ${k}`).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
  it("text stays readable on the accent wash and white text stays readable on every hero", () => {
    for (const id of PORTAL_THEME_IDS) {
      for (const brand of BRANDS) {
        const v = themeVars(id, brand);
        const label = `${id} / ${brand}`;
        expect(
          contrastRatio(v["--foreground"]!, v["--pt-accent-soft"]!),
          `${label} text on accent wash`,
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(v["--muted-foreground"]!, v["--pt-accent-soft"]!),
          `${label} muted on accent wash`,
        ).toBeGreaterThanOrEqual(4.5);
        for (const end of ["--pt-hero-from", "--pt-hero-to"])
          expect(
            contrastRatio(v["--pt-on-hero"]!, v[end]!),
            `${label} white on ${end}`,
          ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
  it("every theme keeps text readable for every brand colour (WCAG AA for body text)", () => {
    for (const id of PORTAL_THEME_IDS) {
      for (const brand of BRANDS) {
        const v = themeVars(id, brand);
        const label = `${id} / ${brand}`;
        expect(
          contrastRatio(v["--foreground"]!, v["--background"]!),
          `${label} text on page`,
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(v["--muted-foreground"]!, v["--background"]!),
          `${label} muted on page`,
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(v["--card-foreground"]!, v["--card"]!),
          `${label} text on card`,
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(v["--muted-foreground"]!, v["--card"]!),
          `${label} muted on card`,
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(v["--muted-foreground"]!, v["--muted"]!),
          `${label} muted on muted`,
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(v["--pt-on-accent"]!, v["--pt-accent"]!),
          `${label} text on accent`,
        ).toBeGreaterThanOrEqual(4.2);
      }
    }
  });
  it("the midnight accent stands out from its dark card for any brand colour", () => {
    for (const brand of BRANDS) {
      const v = themeVars("midnight", brand);
      expect(contrastRatio(v["--pt-accent"]!, v["--card"]!)).toBeGreaterThanOrEqual(3);
    }
  });
  it("portalAccent matches the theme's accent variable", () => {
    expect(portalAccent("block", "#e11d48")).toBe("#e11d48");
    expect(portalAccent("midnight", "#0a2540")).toBe(
      themeVars("midnight", "#0a2540")["--pt-accent"],
    );
  });
});

describe("theme definitions", () => {
  it("has a definition for every id, and only Lite avoids images", () => {
    for (const id of PORTAL_THEME_IDS) expect(PORTAL_THEMES[id].id).toBe(id);
    expect(PORTAL_THEME_IDS.filter((id) => !PORTAL_THEMES[id].usesImages)).toEqual(["lite"]);
  });
});

describe("plan formatting", () => {
  it("maps speed to 0-4 bars", () => {
    expect(speedBars(null)).toBe(0);
    expect(speedBars(512)).toBe(1);
    expect(speedBars(2000)).toBe(1);
    expect(speedBars(5000)).toBe(2);
    expect(speedBars(10000)).toBe(3);
    expect(speedBars(20000)).toBe(4);
  });
  it("uses singular units for 1", () => {
    expect(formatDuration(1, "hours")).toBe("1 hour");
    expect(formatDuration(3, "hours")).toBe("3 hours");
    expect(formatDuration(1, "day")).toBe("1 day");
    expect(formatDuration(null, "days")).toBe("");
  });
});

describe("best value plan", () => {
  const plan = (id: string, price: number, value: number, unit: string) => ({
    id,
    price,
    duration_value: value,
    duration_unit: unit,
  });
  it("converts plan lengths to minutes", () => {
    expect(planMinutes(30, "minutes")).toBe(30);
    expect(planMinutes(3, "hours")).toBe(180);
    expect(planMinutes(1, "days")).toBe(1440);
    expect(planMinutes(1, "weeks")).toBe(10080);
    expect(planMinutes(null, "hours")).toBe(0);
    expect(planMinutes(2, "fortnights")).toBe(0);
  });
  it("marks the plan with the clearly lowest price per minute", () => {
    expect(
      bestValuePlanId([
        plan("a", 10, 30, "minutes"),
        plan("b", 30, 3, "hours"),
        plan("c", 100, 1, "days"),
      ]),
    ).toBe("c");
  });
  it("marks nothing when there are fewer than three plans", () => {
    expect(bestValuePlanId([plan("a", 10, 30, "minutes"), plan("c", 100, 1, "days")])).toBeNull();
  });
  it("marks nothing when the top two are about equal, or lengths are unknown", () => {
    expect(
      bestValuePlanId([
        plan("a", 60, 1, "hours"),
        plan("b", 120, 2, "hours"),
        plan("c", 250, 3, "hours"),
      ]),
    ).toBeNull();
    expect(
      bestValuePlanId([
        { id: "a", price: 10, duration_value: null, duration_unit: null },
        { id: "b", price: 20, duration_value: null, duration_unit: null },
        { id: "c", price: 30, duration_value: null, duration_unit: null },
      ]),
    ).toBeNull();
  });
  it("accepts prices that arrive as strings", () => {
    expect(
      bestValuePlanId([
        { ...plan("a", 0, 30, "minutes"), price: "10.00" },
        { ...plan("b", 0, 3, "hours"), price: "30.00" },
        { ...plan("c", 0, 1, "days"), price: "100.00" },
      ]),
    ).toBe("c");
  });
});
