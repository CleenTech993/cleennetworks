import { expect, it } from "vitest";
import { buildWanFailoverLines } from "../src/lib/wan-failover";

it("sets up the chosen port and ignores unknown ones", () => {
  const on = buildWanFailoverLines("ether3").join("\n");
  expect(on).toContain("interface=ether3");
  expect(on).toContain("netgrid-failover");
  for (const value of [null, "ether1", 'ether2"; /system reset']) {
    const off = buildWanFailoverLines(value).join("\n");
    expect(off).not.toContain("dhcp-client add");
    expect(off).not.toContain("reset");
  }
});
