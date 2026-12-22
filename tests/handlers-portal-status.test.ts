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
import { hashPortalStatusCode } from "@/lib/portal-status-otp.server";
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
    .seed("payments", [
      {
        id: "payment-1",
        tenant_id: TENANT,
        phone: PHONE,
        status: "success",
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

describe("public portal subscription status", () => {
  it("does not reveal status until a one-time SMS code is verified", async () => {
    const requestResponse = await send({ action: "request", phone: "0712345678" });
    expect(requestResponse.status).toBe(200);
    expect(await json(requestResponse)).toEqual({ sent: true });
    expect(smsMessage).toMatch(/\b\d{6}\b/);

    const code = smsMessage.match(/\b(\d{6})\b/)?.[1];
    expect(code).toBeDefined();
    const verifyResponse = await send({ action: "verify", phone: "0712345678", code });
    expect(verifyResponse.status).toBe(200);
    expect(await json(verifyResponse)).toEqual({
      active: { expires_at: "2099-01-01T00:00:00.000Z" },
    });

    const replayResponse = await send({ action: "verify", phone: "0712345678", code });
    expect(replayResponse.status).toBe(400);
  });

  it("returns the same response without sending a code for an unregistered number", async () => {
    const response = await send({ action: "request", phone: "0712345679" });

    expect(response.status).toBe(200);
    expect(await json(response)).toEqual({ sent: true });
    expect(sendSms).not.toHaveBeenCalled();
    expect(h.db.rows("portal_status_otp_challenges")).toHaveLength(0);
  });

  it("rejects a wrong code and stores only a keyed code hash", async () => {
    const requestResponse = await send({ action: "request", phone: PHONE });
    expect(requestResponse.status).toBe(200);
    const challenge = h.db.rows("portal_status_otp_challenges")[0];
    expect(challenge?.code_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(challenge?.code_hash).not.toBe(smsMessage.match(/\b\d{6}\b/)?.[0]);

    const wrongResponse = await send({ action: "verify", phone: PHONE, code: "000000" });
    expect(wrongResponse.status).toBe(400);
    expect(h.db.rows("portal_status_otp_challenges")[0]?.attempts).toBe(1);
  });

  it("rejects an expired verification code", async () => {
    await send({ action: "request", phone: PHONE });
    const challenge = h.db.rows("portal_status_otp_challenges")[0];
    if (!challenge) throw new Error("Expected a stored verification challenge.");
    challenge.expires_at = "2020-01-01T00:00:00.000Z";

    const response = await send({ action: "verify", phone: PHONE, code: "123456" });

    expect(response.status).toBe(400);
    expect(await json(response)).toMatchObject({ error: "The code is invalid or expired." });
  });

  it("does not serve subscription status through the old phone-only GET request", async () => {
    const response = await call(Route, "GET", {
      params: { slug: SLUG },
      url: `https://portal.test/api/public/portal/${SLUG}/status?phone=${PHONE}`,
    });

    expect(response.status).toBe(405);
    expect(await json(response)).toMatchObject({ error: "Phone verification is required." });
  });

  it("binds the stored code hash to the exact number and tenant", async () => {
    const expected = await hashPortalStatusCode("test-sms-secret", TENANT, PHONE, "123456");
    const otherTenant = await hashPortalStatusCode(
      "test-sms-secret",
      "22222222-2222-4222-8222-222222222222",
      PHONE,
      "123456",
    );
    expect(expected).not.toBe(otherTenant);
  });
});