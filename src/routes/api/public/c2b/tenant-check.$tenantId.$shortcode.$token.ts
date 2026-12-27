import { createFileRoute } from "@tanstack/react-router";
import { Route as Handler } from "@/routes/api/public/mpesa/c2b-validation.$tenantId.$shortcode.$token";

// Safaricom refuses to register callback URLs that contain "mpesa", so this is the
// address we give it. The handler is shared with the older path.
export const Route = createFileRoute("/api/public/c2b/tenant-check/$tenantId/$shortcode/$token")({
  server: Handler.options.server as never,
});
