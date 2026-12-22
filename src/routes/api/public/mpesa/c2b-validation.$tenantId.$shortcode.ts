import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/mpesa/c2b-validation/$tenantId/$shortcode")({
  server: {
    handlers: {
      POST: async () =>
        Response.json(
          { ResultCode: 1, ResultDesc: "Callback registration required" },
          { status: 410, headers: { "cache-control": "no-store" } },
        ),
    },
  },
});
