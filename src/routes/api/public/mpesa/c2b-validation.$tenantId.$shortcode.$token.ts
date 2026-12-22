import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute(
  "/api/public/mpesa/c2b-validation/$tenantId/$shortcode/$token",
)({
  server: {
    handlers: {
      POST: async ({ params }) => {
        try {
          const { authorizeTenantC2bCallback } = await import("@/lib/mpesa-callback-auth.server");
          const authorized = await authorizeTenantC2bCallback(
            params.tenantId,
            params.shortcode,
            params.token,
          );
          if (!authorized) {
            return Response.json(
              { ResultCode: 1, ResultDesc: "Invalid callback registration" },
              { status: 404, headers: { "cache-control": "no-store" } },
            );
          }
          return Response.json({ ResultCode: 0, ResultDesc: "Accepted" });
        } catch (error) {
          console.error("C2B validation authentication failed", error);
          return Response.json(
            { ResultCode: 1, ResultDesc: "Callback unavailable" },
            { status: 503, headers: { "cache-control": "no-store" } },
          );
        }
      },
    },
  },
});