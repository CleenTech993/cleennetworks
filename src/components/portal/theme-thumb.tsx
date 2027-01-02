import { PortalPreview } from "./preview";
import type { PortalThemeId } from "@/lib/portal-themes";

const PHONE_W = 390;

/**
 * A small, non-interactive picture of a theme: the real portal rendered at phone width and
 * scaled down, so the thumbnail always matches what customers will see.
 */
export function ThemeThumb({
  themeId,
  brand,
  name,
  width = 156,
  height = 196,
}: {
  themeId: PortalThemeId;
  brand: string;
  name?: string;
  width?: number;
  height?: number;
}) {
  const scale = width / PHONE_W;
  return (
    <div
      aria-hidden
      className="pointer-events-none relative mx-auto select-none overflow-hidden rounded-[1.1rem] border-[3px] border-slate-900 bg-white shadow-md"
      style={{ width, height }}
    >
      <div
        // `inert` keeps the scaled copy out of keyboard and screen-reader navigation.
        {...{ inert: true }}
        className="absolute left-0 top-0 origin-top-left"
        style={{ width: PHONE_W, transform: `scale(${scale})` }}
      >
        <PortalPreview themeId={themeId} brand={brand} name={name || "Your Wi-Fi"} />
      </div>
    </div>
  );
}
