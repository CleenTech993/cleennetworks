import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeDb } from "./helpers/fake-supabase";
import { call, json } from "./helpers/call";
import { h } from "./helpers/setup";

vi.mock("@/integrations/supabase/client.server", () => ({
  get supabaseAdmin() {
    return h.db;
  },
}));
vi.mock("@/lib/tenant-service-secrets.server", () => ({
  loadTenantServiceSecrets: vi.fn(),
}));
vi.mock("@/lib/sms.server", () => ({ sendSms: vi.fn() }));
import { loadTenantServiceSecrets } from "@/lib/tenant-service-secrets.server";
import { sendSms } from "@/lib/sms.server";
import { Route } from "@/routes/api/public/portal/$slug/status";

const TENANT = "11111111-1111-4111-8111-111111111111";
const PHONE = "254712345678";
const SLUG = "north-isp";
let smsMessage = "";
let requestCount = 0;

const send = (body: unknown, ip = `198.51.100.${++requestCount}`) =>
  call(Route, "POST", { params: { slug: SLUG }, body, ip });

beforeEach(() => {
  vi.clearAllMocks();
  smsMessage = "";
  requestCount = 0;
  h.db = new FakeDb()
    .seed("tenants", [{ id: TENANT, slug: SLUG }])
    .seed("packages", [{ id: "pkg-1", tenant_id: TENANT, kind: "hotspot" }])
    .seed("payments", [
      {
        id: "payment-1",
        tenant_id: TENANT,
        phone: PHONE,
        status: "success",
        mpesa_receipt: "ULR2D800TL",
        package_id: "pkg-1",
        expires_at: "2099-01-01T00:00:00.000Z",
        created_at: "2026-01-01T00:00:00.000Z",
      },
    ]);
  vi.mocked(loadTenantServiceSecrets).mockResolvedValue({
    AT_USERNAME: "tenant",
    AT_API_KEY: "test-sms-secret",
  });
  vi.mocked(sendSms).mockImplementation(async (_tenantId, _numbers, message) => {
    smsMessage = message;
    return { ok: true };
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("public portal access code by SMS", () => {
  it("texts the active code without returning it to the browser", async () => {
    const response = await send({ action: "request", phone: "0712345678" });
    expect(await json(response)).toEqual({ sent: true });
    expect(smsMessage).toContain("ULR2D800TL");
    expect(sendSms).toHaveBeenCalledWith(TENANT, [`+${PHONE}`], expect.any(String));
  });

  it("answers the same way but sends nothing for an unknown number", async () => {
    const response = await send({ action: "request", phone: "0712345679" });
    expect(await json(response)).toEqual({ sent: true });
    expect(sendSms).not.toHaveBeenCalled();
  });

  it("sends nothing once the plan has expired", async () => {
    h.db.rows("payments")[0]!.expires_at = "2020-01-01T00:00:00.000Z";
    await send({ action: "request", phone: PHONE });
    expect(sendSms).not.toHaveBeenCalled();
  });

  it("does not serve anything through a GET request", async () => {
    const response = await call(Route, "GET", {
      params: { slug: SLUG },
      url: `https://portal.test/api/public/portal/${SLUG}/status?phone=${PHONE}`,
    });
    expect(response.status).toBe(405);
  });
});
