import { describe, expect, it } from "vitest";
import { buildTvSyncLines, isRandomizedMac, isTvActive, normalizeMac } from "../src/lib/tv";

const NOW = Date.parse("2026-10-24T12:00:00Z");
const FUTURE = "2026-10-25T12:00:00Z";
const PAST = "2026-10-23T12:00:00Z";

describe("normalizeMac", () => {
  it("accepts the common notations", () => {
    for (const m of [
      "aa:bb:cc:dd:ee:ff",
      "AA-BB-CC-DD-EE-FF",
      "aabb.ccdd.eeff",
      " AABBCCDDEEFF ",
    ]) {
      expect(normalizeMac(m)).toBe("AA:BB:CC:DD:EE:FF");
    }
  });
  it("rejects malformed, multicast and empty addresses", () => {
    for (const m of [
      "",
      "AA:BB:CC",
      "AA:BB:CC:DD:EE:GG",
      "01:00:5E:00:00:01",
      "FF:FF:FF:FF:FF:FF",
      "00:00:00:00:00:00",
    ]) {
      expect(normalizeMac(m)).toBeNull();
    }
  });
  it("rejects anything that could escape a RouterOS string", () => {
    expect(normalizeMac('AA:BB:CC:DD:EE:F"; /system reset-configuration')).toBeNull();
    expect(normalizeMac("AA:BB:CC:DD:EE:FF\n/ip hotspot")).toBeNull();
  });
});

describe("isRandomizedMac", () => {
  it("detects the locally-administered bit", () => {
    expect(isRandomizedMac("DA:A1:19:00:00:01")).toBe(true);
    expect(isRandomizedMac("AC:5A:14:00:00:01")).toBe(false);
  });
});

describe("isTvActive", () => {
  const base = { mac_address: "AA:BB:CC:DD:EE:FF", status: "active", expires_at: FUTURE };
  it("is true only for active, unexpired devices", () => {
    expect(isTvActive(base, NOW)).toBe(true);
    expect(isTvActive({ ...base, expires_at: PAST }, NOW)).toBe(false);
    expect(isTvActive({ ...base, expires_at: null }, NOW)).toBe(false);
    expect(isTvActive({ ...base, status: "pending" }, NOW)).toBe(false);
    expect(isTvActive({ ...base, status: "blocked" }, NOW)).toBe(false);
  });
});

describe("buildTvSyncLines", () => {
  it("lists only currently-allowed MACs, de-duplicated", () => {
    const out = buildTvSyncLines(
      [
        { mac_address: "AA:BB:CC:DD:EE:01", status: "active", expires_at: FUTURE },
        { mac_address: "AA:BB:CC:DD:EE:01", status: "active", expires_at: FUTURE },
        { mac_address: "AA:BB:CC:DD:EE:02", status: "active", expires_at: PAST },
        { mac_address: "AA:BB:CC:DD:EE:03", status: "blocked", expires_at: FUTURE },
      ],
      NOW,
    ).join("\n");
<<<<<<< HEAD
    expect(out).toContain(':local ngTvWanted ",AA:BB:CC:DD:EE:01,"');
    expect(out).not.toContain(":toarray");
=======
    expect(out).toContain(':toarray "AA:BB:CC:DD:EE:01"');
>>>>>>> 6aeffd16cee102d6a0e568c65a10f345a007c1ca
    expect(out).not.toContain("EE:02");
    expect(out).not.toContain("EE:03");
    expect(out).toContain('add name="AA:BB:CC:DD:EE:01" password="" server=netgrid-hs');
    expect(out).not.toContain("type=bypassed");
  });
  it("still emits cleanup when no TV is active, so expired TVs are cut off", () => {
    const out = buildTvSyncLines([], NOW).join("\n");
<<<<<<< HEAD
    expect(out).toContain(':local ngTvWanted ","');
=======
    expect(out).toContain(':toarray ""');
>>>>>>> 6aeffd16cee102d6a0e568c65a10f345a007c1ca
    expect(out).toContain("/ip hotspot ip-binding");
    expect(out).toContain("remove $b");
    expect(out).toContain("ip hotspot active remove");
    expect(out).toContain('find where comment="netgrid-tv"');
    expect(out).toContain("/ip hotspot cookie remove [find where user=$m]");
  });
  it("applies the paid download and upload caps and reconnects changed profiles", () => {
    const out = buildTvSyncLines(
      [
        {
          mac_address: "AA:BB:CC:DD:EE:01",
          status: "active",
          expires_at: FUTURE,
          download_kbps: 8000,
          upload_kbps: 1500,
        },
      ],
      NOW,
    ).join("\n");
    expect(out).toContain('rate-limit="1500k/8000k"');
    expect(out).toContain("profile=netgrid-tv-s1500-8000");
    expect(out).toContain('/ip hotspot active remove [find where user="AA:BB:CC:DD:EE:01"]');
    expect(out).toContain("mac-auth-mode=mac-as-username");
<<<<<<< HEAD
    // MAC login is switched on only when the hotspot profile is not already set up for it
    expect(out).toContain('[:typeof [:find $ngLb ",mac,"]] = "nil"');
  });
  it("does not rewrite a TV user or profile that already matches", () => {
    const out = buildTvSyncLines(
      [{ mac_address: "AA:BB:CC:DD:EE:01", status: "active", expires_at: FUTURE, download_kbps: 8000, upload_kbps: 1500 }],
      NOW,
    ).join("\n");
    expect(out).toContain('(("" . [get $ngU mac-address]) != "AA:BB:CC:DD:EE:01")');
    expect(out).toContain('("" . [get $ngP rate-limit]) != "1500k/8000k"');
    expect(out).not.toMatch(/\bset \[find where name=/);
=======
>>>>>>> 6aeffd16cee102d6a0e568c65a10f345a007c1ca
  });
  it("never emits an address that fails validation", () => {
    const out = buildTvSyncLines(
      [{ mac_address: 'AA"; :log error "x', status: "active", expires_at: FUTURE }],
      NOW,
    ).join("\n");
<<<<<<< HEAD
    expect(out).toContain(':local ngTvWanted ","');
=======
    expect(out).toContain(':toarray ""');
>>>>>>> 6aeffd16cee102d6a0e568c65a10f345a007c1ca
    expect(out).not.toContain(":log error");
  });
});
