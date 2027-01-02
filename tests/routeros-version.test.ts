import { expect, it } from "vitest";
import { buildHeartbeatLines } from "../src/lib/router-agents";
import { mikrotikProvisionCommand } from "../src/lib/router-provisioning";
const url = "https://example.com/api/public/router/heartbeat/abc";
it("keeps version 6 unchanged and adapts version 7", () => {
  const v6 = buildHeartbeatLines(url).join("\n");
  const v7 = buildHeartbeatLines(url, 7).join("\n");
  expect(v6).not.toContain(":parse");
  expect(v7.match(/:parse/g)).toHaveLength(2);
  expect(mikrotikProvisionCommand("https://a.com", "t")).not.toContain("ros=");
  expect(mikrotikProvisionCommand("https://a.com", "t", 7)).toContain("router.rsc\\?ros=7\"");
});
