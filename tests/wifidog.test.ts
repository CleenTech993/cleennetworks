import { describe, expect, it } from "vitest";
import { wifidogAuthUrl } from "@/lib/wifidog";

describe("wifidogAuthUrl", () => {
  it("builds the device sign-in address", () => {
    expect(wifidogAuthUrl("192.168.110.1", "2060", "AA:BB:CC:DD:EE:FF")).toBe(
      "http://192.168.110.1:2060/wifidog/auth?token=AABBCCDDEEFF",
    );
  });
  it("refuses public or malformed addresses", () => {
    for (const address of ["8.8.8.8", "10.evil.com", "192.168.1.1.evil.com", null])
      expect(wifidogAuthUrl(address, "2060", "AA:BB:CC:DD:EE:FF")).toBeNull();
  });
});
