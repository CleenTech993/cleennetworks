export const PORTAL_LAYOUTS = [
  ["list", "List"],
  ["grid", "Grid"],
  ["compact", "Compact"],
] as const;
export const PORTAL_ANIMATIONS = [
  ["none", "None"],
  ["lights", "Floating lights"],
  ["aurora", "Aurora glow"],
  ["bubbles", "Rising bubbles"],
] as const;
export type PortalLayout = (typeof PORTAL_LAYOUTS)[number][0];
export type PortalAnimation = (typeof PORTAL_ANIMATIONS)[number][0];

export const resolveLayout = (v: unknown): PortalLayout =>
  PORTAL_LAYOUTS.find(([id]) => id === v)?.[0] ?? "list";
export const resolveAnimation = (v: unknown): PortalAnimation =>
  PORTAL_ANIMATIONS.find(([id]) => id === v)?.[0] ?? "none";

/** Wrapper for the plan list. */
export const planListClass = (layout: PortalLayout) =>
  layout === "grid" ? "grid grid-cols-2 gap-2" : layout === "compact" ? "space-y-1" : "space-y-2";
