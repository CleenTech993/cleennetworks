import { describe, expect, it } from "bun:test";
import { buildManagedBlockLines, buildMacUserLines, buildNameSet } from "@/lib/routeros-script";
import { fetchAllPages } from "@/lib/paged-query";

describe("buildNameSet", () => {
  it("chunks long lists so no RouterOS string passes 4096 bytes", () => {
    const items = Array.from({ length: 900 }, (_, i) => `user${i}.home`);
    const set = buildNameSet("ngW", items);
    expect(set.chunks).toBeGreaterThan(1);
    for (const l of set.lines) expect(l.length).toBeLessThan(3200);
    const all = set.lines.join("");
    for (const i of [0, 450, 899]) expect(all).toContain(`,user${i}.home,`);
    expect(set.missingFrom("k")).toContain("ngW2");
  });
  it("skips names that would break the list", () => {
    const set = buildNameSet("ngW", ["ok", "a,b", 'q"x', "sp ace", ""]);
    expect(set.lines.join("")).toContain(",ok,");
    expect(set.lines.join("")).not.toMatch(/a,b|sp ace|q"x/);
  });
});

describe("buildManagedBlockLines", () => {
  const mk = (extra = "") =>
    buildManagedBlockLines({
      menu: "/ip firewall filter",
      prefix: "netgrid-x",
      adds: [`add chain=forward comment="netgrid-x ng:__TAG__"${extra}`],
      failure: "fail",
    }).join("\n");
  it("is stable for identical input and changes its tag when a rule changes", () => {
    expect(mk()).toBe(mk());
    expect(mk()).not.toBe(mk(" action=drop"));
    expect(mk()).not.toContain("__TAG__");
    expect(mk()).toMatch(/ng:[0-9a-f]{16}/);
  });
});

describe("buildMacUserLines", () => {
  it("adds when missing and only sets when different", () => {
    const l = buildMacUserLines({ mac: "AA:BB:CC:DD:EE:01", profile: "p", comment: "c", conflictLog: "x", failureLog: "y" });
    expect(l).toContain("add name=");
    expect(l).toContain('("" . [get $ngU profile]) != "p"');
    expect(l.split("{").length).toBe(l.split("}").length);
  });
});

describe("fetchAllPages", () => {
  const src = (n: number) => async (from: number, to: number) => ({
    data: Array.from({ length: Math.max(0, Math.min(to + 1, n) - from) }, (_, i) => from + i),
    error: null,
  });
  it("reads past the 1000-row cap", async () => {
    const r = await fetchAllPages(src(2300));
    expect(r.data).toHaveLength(2300);
  });
  it("returns an error rather than a partial list", async () => {
    const r = await fetchAllPages(async (f) => (f === 0 ? { data: [1, 2], error: null } : { data: null, error: { message: "boom" } }), { pageSize: 2 });
    expect(r.data).toBeNull();
    expect(r.error?.message).toBe("boom");
  });
  it("refuses an unbounded list", async () => {
    const r = await fetchAllPages(src(50), { pageSize: 10, maxRows: 20 });
    expect(r.data).toBeNull();
  });
});
