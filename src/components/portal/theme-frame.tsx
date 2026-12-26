import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { PortalAnimation } from "@/lib/portal-options";
import { PORTAL_THEMES, themeVars, safeImageUrl, type PortalThemeId } from "@/lib/portal-themes";

/**
 * Wraps content in a captive-portal theme. The theme sets CSS variables on this element,
 * and seamlessly applies custom uploaded background artwork.
 */
export function PortalThemeFrame({
  themeId,
  brand,
  backgroundUrl,
  className,
  children,
  animation,
}: {
  themeId: PortalThemeId;
  brand: string | null | undefined;
  backgroundUrl?: string | null;
  className?: string;
  children: ReactNode;
  animation?: PortalAnimation;
}) {
  const theme = PORTAL_THEMES[themeId];
  const safeBg = safeImageUrl(backgroundUrl);
  const onPhoto = Boolean(safeBg) && (themeId === "custom" || !theme.sheet);
  const customBgStyle: CSSProperties = onPhoto
    ? {
        backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.45), rgba(0, 0, 0, 0.65)), url("${safeBg}")`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }
    : {};

  return (
    <div
      data-portal-theme={themeId}
      className={cn(
        "portal-root bg-background text-foreground",
        theme.dark && "dark",
        onPhoto && "pt-on-photo",
        (!animation || animation === "none") && safeBg?.endsWith("#live") && "pt-live",
        animation && animation !== "none" && `pt-anim-${animation}`,
        className,
      )}
      style={{ ...(themeVars(themeId, brand) as CSSProperties), ...customBgStyle }}
    >
      {children}
    </div>
  );
}
