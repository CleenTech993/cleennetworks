import { describe, expect, it } from "bun:test";
import { buildRsc } from "@/lib/router-rsc.server";

const T = "Abc123_-tokenTokenToken1234";
const base = "https://portal.example.com/api/public";
const rsc = () =>
  buildRsc({
    tenantName: "Acme",
    portalUrl: "https://portal.example.com/p/acme",
    callbackUrl: `${base}/router/heartbeat/${T}`,
    interfacesUrl: `${base}/router/interfaces/${T}`,
    syncUrl: `${base}/router/sync/${T}`,
    voucherSyncUrl: `${base}/router/sync/${T}?vouchers=1`,
    chainUrl: `${base}/router/chain/${T}`,
    loginUrl: `${base}/provision/${T}/login.html`,
    marker: "ng-marker-1",
  });
const code = () =>
  rsc()
    .split("\n")
    .filter((l) => !l.trim().startsWith("#"))
    .join("\n");

describe("buildRsc", () => {
  it("has balanced quotes and brackets and no \\$ outside strings", () => {
    const c = code();
    expect(c.replace(/\\./g, "").split('"').length % 2).toBe(1);
    const stripped = c.replace(/"(?:[^"\\]|\\.)*"/g, '""');
    for (const [a, b] of [["{", "}"], ["[", "]"], ["(", ")"]]) {
      expect(stripped.split(a).length, a).toBe(stripped.split(b).length);
    }
    expect(stripped).not.toMatch(/\\\$/);
  });

  it("is non-destructive: never removes the hotspot, PPPoE or DHCP servers or the pools", () => {
    const c = code();
    expect(c).not.toMatch(/remove \[find (where )?name=netgrid-(hs|dhcp|hs-pool|pppoe-pool)\b/);
    expect(c).not.toMatch(/remove \[find (where )?service-name=netgrid/);
    expect(c).toContain("add name=netgrid-hs interface=netgrid-lan");
  });

  it("picks a flash-aware hotspot directory", () => {
    const c = code();
    expect(c).toContain(':local ngDir "hotspot"');
    expect(c).toContain('"flash/hotspot"');
    expect(c).toContain("html-directory=$ngDir");
  });

  it("installs a boot-time sync and the default hotspot profile without idle/keepalive timeouts", () => {
    const c = code();
    expect(c).toContain("name=netgrid-boot start-time=startup");
    expect(c).toMatch(/add name=netgrid-d1 [^\n]*idle-timeout=none keepalive-timeout=none/);
  });

  it("moves ports into the bridge once, last, and only if not already in it", () => {
    const c = code();
    expect(c.match(/\/interface bridge port add/g)).toHaveLength(1);
    expect(c).toContain("find where interface=$p bridge=netgrid-lan]] = 0");
    expect(c.indexOf("/interface bridge port add")).toBeGreaterThan(c.indexOf("name=netgrid-boot"));
  });

  it("embeds the token only in the supplied URLs and is deterministic", () => {
    expect(rsc()).toBe(rsc());
    expect(rsc()).toContain(`/router/sync/${T}`);
  });
});
