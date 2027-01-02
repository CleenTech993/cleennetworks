import { ShieldCheck, Wifi } from "lucide-react";
import { safeImageUrl, type PortalThemeDef } from "@/lib/portal-themes";

interface HeaderProps {
  theme: PortalThemeDef;
  name: string;
  logoUrl: string | null | undefined;
  backgroundUrl: string | null | undefined;
  welcomeText: string | null | undefined;
  /** Brand fill colour (already adjusted for the theme). */
  accent: string;
}

/** Themes whose header is a dark gradient band (the rest sit on a soft tinted backdrop). */
const DARK_BAND = new Set(["corporate", "neon", "midnight", "festive", "celebration", "ramadan"]);

/** Top of the captive portal. One variant per theme. */
export function PortalHeader({
  theme,
  name,
  logoUrl,
  backgroundUrl,
  welcomeText,
  accent,
}: HeaderProps) {
  const logo = theme.usesImages ? safeImageUrl(logoUrl) : null;
  const photo = theme.usesImages ? safeImageUrl(backgroundUrl) : null;
  const welcome = welcomeText || "Choose a plan to get online.";
  const dark = DARK_BAND.has(theme.id);

  const mark = (small?: boolean) => (
    <div className={`pt-logo${small ? " pt-logo--sm" : ""}`}>
      {logo ? <img src={logo} alt={name} /> : <Wifi className="h-1/2 w-1/2" aria-hidden />}
    </div>
  );
  const pill = (
    <span className="pt-pill">
      <ShieldCheck aria-hidden />
      Pay securely with M-Pesa
    </span>
  );

  switch (theme.header) {
    case "left":
      return (
        <header
          className="pt-bare-header pt-hero pt-hero--overlap"
          data-kind="left"
          data-tone={dark ? "dark" : "light"}
          data-motif={theme.motif}
          data-align="left"
        >
          <div className="pt-hero__inner mx-auto max-w-xl px-4 pb-16 pt-9">
            <div className="flex items-center gap-3">
              {mark(true)}
              <div className="min-w-0">
                <h1 className="pt-heading pt-hero__title !mt-0 !text-[1.4rem] break-words">
                  {name}
                </h1>
              </div>
            </div>
            <p className="pt-hero__welcome">{welcome}</p>
            <div className="mt-4">{pill}</div>
          </div>
        </header>
      );

    case "block":
      return (
        <header
          className="mb-5 border-b-[3px] px-4 pb-7 pt-10"
          style={{
            backgroundColor: accent,
            color: "var(--pt-on-accent)",
            borderColor: "var(--pt-ink)",
          }}
        >
          <div className="mx-auto max-w-xl">
            <div className="flex items-center gap-3">
              {logo ? (
                <img
                  src={logo}
                  alt={name}
                  className="h-12 w-12 shrink-0 border-2 bg-white object-contain p-1"
                  style={{ borderColor: "var(--pt-ink)" }}
                />
              ) : null}
              <h1 className="pt-heading text-3xl font-extrabold leading-none tracking-tight">
                {name}
              </h1>
            </div>
            <p className="mt-3 max-w-[34ch] text-sm font-medium leading-relaxed">{welcome}</p>
          </div>
        </header>
      );

    case "photo":
      return (
        <header
          className="pt-hero"
          data-kind="photo"
          data-tone="dark"
          data-motif={theme.motif}
          data-has-photo={photo ? "" : undefined}
        >
          {photo && (
            <img
              src={photo}
              alt=""
              className="absolute inset-0 -z-10 h-full w-full object-cover"
              loading="eager"
            />
          )}
          <div className="pt-hero__shade" />
          <div className="pt-hero__inner mx-auto w-full max-w-xl px-4 pb-11 pt-14">
            <div className="flex items-end gap-3">
              {(logo || !photo) && mark(true)}
              <h1 className="pt-heading pt-hero__title !mt-0 break-words">{name}</h1>
            </div>
            <p className="pt-hero__welcome">{welcome}</p>
          </div>
        </header>
      );

    case "plain":
      return (
        <header className="pt-bare-header mx-auto max-w-xl px-4 pb-4 pt-8">
          <h1 className="pt-heading text-xl font-bold">{name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{welcome}</p>
          <div
            className="mt-4 border-b-2 border-dotted"
            style={{ borderColor: "var(--foreground)" }}
          />
        </header>
      );

    case "centered":
    default:
      return (
        <header
          className={`pt-bare-header pt-hero${dark ? " pt-hero--overlap" : ""}`}
          data-kind="centered"
          data-tone={dark ? "dark" : "light"}
          data-motif={theme.motif}
          data-align="center"
        >
          <div
            className={`pt-hero__inner mx-auto flex max-w-xl flex-col items-center px-4 text-center ${dark ? "pb-16 pt-9" : "pb-6 pt-9"}`}
          >
            {mark()}
            <h1 className="pt-heading pt-hero__title mt-4 break-words">{name}</h1>
            <p className="pt-hero__welcome">{welcome}</p>
            <div className="mt-4">{pill}</div>
          </div>
        </header>
      );
  }
}
