// WAN failover for MikroTik: ether1 is the main link, a port the tenant picks is the backup.
// Pure functions. Each emitted command is one line and safe to run again on every sync.

import { buildSchedulerLines, buildScriptInstallLines } from "./routeros-script";

export const WAN2_PORTS = ["ether2", "ether3", "ether4", "ether5", "sfp1", "sfp-sfpplus1"] as const;

export const toWan2Port = (value: unknown): string | null =>
  WAN2_PORTS.find((port) => port === value) ?? null;

// Only reachable through ether1 (the firewall rule below), so it tests the main link even after
// customers have moved to the backup.
const CHECK_IP = "1.0.0.1";

const FAILOVER_SCRIPT = `
:local c [/ip dhcp-client find where interface=ether1]
:if ([:len $c] > 0) do={
  :local gw [:tostr [/ip dhcp-client get $c gateway]]
  :if ([:len $gw] > 0) do={
    :local r [/ip route find where comment="netgrid-wan1-check"]
    :if ([:len $r] = 0) do={ /ip route add dst-address=${CHECK_IP}/32 gateway=$gw comment="netgrid-wan1-check" } else={ :if ([:tostr [/ip route get $r gateway]] != $gw) do={ /ip route set $r gateway=$gw } }
  }
  :local ok [/ping ${CHECK_IP} count=3]
  :local dist [:tostr [/ip dhcp-client get $c default-route-distance]]
  :if (($ok = 0) && ($dist != "20")) do={
    /ip dhcp-client set $c default-route-distance=20
    /ip firewall connection remove [find]
    :log warning "NetGrid: main internet is down, using the backup"
  }
  :if (($ok >= 2) && ($dist = "20")) do={
    /ip dhcp-client set $c default-route-distance=1
    /ip firewall connection remove [find]
    :log info "NetGrid: main internet is back"
  }
}
`;

const guard = (body: string, failure: string) =>
  `:do { ${body} } on-error={ :log warning "NetGrid: ${failure}" }`;

/** Removes backup clients on ports other than `keep` and returns those ports to the customer bridge. */
const releaseOtherPorts = (keep: string) =>
  guard(
    `:foreach c in=[/ip dhcp-client find where comment="netgrid-wan2"] do={ :local i [:tostr [/ip dhcp-client get $c interface]]; :if ($i != "${keep}") do={ /ip dhcp-client remove $c; :if ([:len [/interface bridge port find where interface=$i]] = 0) do={ /interface bridge port add bridge=netgrid-lan interface=$i } } }`,
    "could not release the old backup port",
  );

export function buildWanFailoverLines(wan2: string | null): string[] {
  const port = toWan2Port(wan2);
  if (!port) {
    return [
      guard(
        `:if ([:len [/system scheduler find where name=netgrid-failover]] > 0) do={ /system scheduler remove [find where name=netgrid-failover]; /system script remove [find where name=netgrid-failover]; /ip dhcp-client set [find where interface=ether1] default-route-distance=1; /ip route remove [find where comment="netgrid-wan1-check"]; /ip firewall filter remove [find where comment="netgrid-wan1-check"]; /ip firewall nat remove [find where comment="netgrid wan2 masquerade"] }`,
        "could not turn failover off",
      ),
      releaseOtherPorts(""),
    ];
  }
  return [
    releaseOtherPorts(port),
    guard(
      `:if ([:len [/interface find where name=${port}]] = 0) do={ :error "missing" }; :if ([:len [/ip dhcp-client find where interface=${port}]] = 0) do={ /interface bridge port remove [find where interface=${port}]; /ip dhcp-client add interface=${port} add-default-route=yes default-route-distance=2 use-peer-dns=no disabled=no comment="netgrid-wan2" }`,
      `backup internet could not be set up on ${port}`,
    ),
    guard(
      `:local n [/ip firewall nat find where comment="netgrid wan2 masquerade"]; :if ([:len $n] = 0) do={ /ip firewall nat add chain=srcnat out-interface=${port} action=masquerade comment="netgrid wan2 masquerade" } else={ :if ([:tostr [/ip firewall nat get $n out-interface]] != "${port}") do={ /ip firewall nat set $n out-interface=${port} } }`,
      "backup NAT failed",
    ),
    guard(
      `:if ([:len [/ip firewall filter find where comment="netgrid-wan1-check"]] = 0) do={ /ip firewall filter add chain=output dst-address=${CHECK_IP} out-interface=!ether1 action=drop comment="netgrid-wan1-check" }`,
      "failover check rule failed",
    ),
    ...buildScriptInstallLines("netgrid-failover", FAILOVER_SCRIPT),
    ...buildSchedulerLines("netgrid-failover", "15s", "netgrid-failover"),
  ];
}
