import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/tenant-service-secrets.server", () => ({
  loadTenantServiceSecrets: async () => ({ AT_USERNAME: "mobilesasa", AT_API_KEY: "mbs_test" }),
}));

import { sendSms } from "@/lib/sms.server";

afterEach(() => vi.unstubAllGlobals());

describe("Mobilesasa SMS", () => {
  it("sends with the token and default sender ID", async () => {
    const fetchMock = vi.fn(async () => Response.json({ status: true, responseCode: "0200" }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await sendSms("t", ["0712345678"], "Hi")).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.mobilesasa.com/v1/send/message");
    expect(init.headers).toMatchObject({ Authorization: "Bearer mbs_test" });
    expect(JSON.parse(String(init.body))).toEqual({
      senderID: "MOBILESASA",
      phone: "254712345678",
      message: "Hi",
    });
  });

  it("reports the provider's reason when rejected", async () => {
    vi.stubGlobal("fetch", async () =>
      Response.json({ status: false, message: "The Sender ID is Invalid!" }),
    );
    expect(await sendSms("t", ["0712345678"], "Hi")).toEqual({
      ok: false,
      error: "The Sender ID is Invalid!",
    });
  });
});
