import { useEffect } from "react";

/** After a Ruijie customer pays, sends the browser back so the access point can let it online. */
export function WifidogContinue() {
  useEffect(() => {
    const path = new URLSearchParams(window.location.search).get("wd");
    if (!path || !/^\/api\/wifidog\/[0-9a-f-]{36}\/login\?/i.test(path)) return;
    const timer = window.setInterval(async () => {
      try {
        const res = await fetch(path.replace("/login?", "/auth?"), { cache: "no-store" });
        if ((await res.text()).includes("Auth: 1")) window.location.replace(path);
      } catch {
        // Try again on the next tick.
      }
    }, 5_000);
    return () => window.clearInterval(timer);
  }, []);
  return null;
}
