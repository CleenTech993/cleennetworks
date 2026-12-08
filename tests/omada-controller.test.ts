import { beforeEach, describe, expect, it, vi } from "vitest";

const dnsMock = vi.hoisted(() => ({ lookup: vi.fn() }));
vi.mock("node:dns/promises", () => ({ lookup: dnsMock.lookup }));

import {
  assertSupportedOmadaVersion,
  testOmadaControllerLogin,
} from "../src/lib/omada-controller.server";

describe("Omada Controller version gate", () => {
  it.each(["5.0.15", "5.11.0", "6.0.0", "6.2.0"])("accepts documented version %s", (version) => {
    expect(() => assertSupportedOmadaVersion(version)).not.toThrow();
  });

  it.each(["5.0.14", "4.9.9", "6.2.1", "6.2.10", "invalid"])(
    "rejects unsupported version %s",
    (version) => {
      expect(() => assertSupportedOmadaVersion(version)).toThrow();
    },
  );
});

describe("Omada controller destination validation", () => {
  beforeEach(() => dnsMock.lookup.mockReset());

  const credentials = { username: "operator", password: "test-password" };
  const target = { host: "controller.example.com", port: 443, controllerId: "main" };

  it.each(["127.0.0.1", "10.20.30.40", "169.254.1.1", "192.168.1.2"])(
    "rejects controller host resolving to private address %s",
    async (address) => {
      dnsMock.lookup.mockResolvedValue([{ address, family: 4 }]);

      await expect(testOmadaControllerLogin(target, credentials)).rejects.toThrow(
        "must resolve only to public IPv4 addresses",
      );
    },
  );

  it("rejects mixed public and private DNS answers", async () => {
    dnsMock.lookup.mockResolvedValue([
      { address: "93.184.216.34", family: 4 },
      { address: "10.20.30.40", family: 4 },
    ]);

    await expect(testOmadaControllerLogin(target, credentials)).rejects.toThrow(
      "must resolve only to public IPv4 addresses",
    );
  });

  it("rejects literal IP addresses before DNS lookup", async () => {
    await expect(
      testOmadaControllerLogin(
        { ...target, host: "127.0.0.1" },
        credentials,
      ),
    ).rejects.toThrow("Use a public HTTPS controller hostname");
    expect(dnsMock.lookup).not.toHaveBeenCalled();
  });
});
