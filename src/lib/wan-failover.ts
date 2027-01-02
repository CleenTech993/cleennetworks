// WAN failover for MikroTik: ether1 is the main link, a port the tenant picks is the backup.
// Pure functions. Each emitted command is one line and safe to run again on every sync.

import { buildSchedulerLines, buildScriptInstallLines } from "./routeros-script";

export const WAN2_PORTS = ["ether2", "ether3", "ether4", "ether5", "sfp1", "sfp-sfpplus1"] as const;

export const toWan2Port = (value: unknown): string | null =>
  WAN2_PORTS.find((port) => port === value) ?? null;

// Each check address is only reachable through its own link (route + firewall rule), so the main
// link can still be tested after customers have moved to the backup.
const CHECK_IP = "1.0.0.1";
const BACKUP_CHECK_IP = "149.112.112.112";

export const SLOW_LIMITS_MS = [150, 250, 400] as const;

export const toSlowLimit = (value: unknown): number | null =>
  SLOW_LIMITS_MS.find((ms) => ms === Number(value)) ?? null;

const pinRoute = (iface: string, ip: string, comment: string) => `
  :local gw [:tostr [/ip dhcp-client get [find interface=${iface}] gateway]]
  :if ([:len $gw] > 0) do={
    :local r [/ip route find where comment="${comment}"]
    :if ([:len $r] = 0) do={ /ip route add dst-address=${ip}/32 gateway=$gw comment="${comment}" } else={ :if ([:tostr [/ip route get $r gateway]] != $gw) do={ /ip route set $r gateway=$gw } }
  }`;

// 10 pings per check, every 20 seconds. A dead link switches at once; a poor one only after
// 4 bad checks in a row, and only if the backup is healthy. Returning needs a longer good run.
const failoverScript = (port: string, slowMs: number | null) => `
:if ([:len [/system script job find where script="netgrid-failover"]] > 1) do={ :error "busy" }
:global ngBad; :global ngGood; :global ngGot; :global ngRtt
:if ([:typeof $ngBad] != "num") do={ :set ngBad 0 }
:if ([:typeof $ngGood] != "num") do={ :set ngGood 0 }
:local c [/ip dhcp-client find where interface=ether1]
:if ([:len $c] > 0) do={${pinRoute("ether1", CHECK_IP, "netgrid-wan1-check")}${pinRoute(port, BACKUP_CHECK_IP, "netgrid-wan2-check")}
  :set ngGot 0; :set ngRtt 0
  /tool flood-ping ${CHECK_IP} count=10 do={ :global ngGot; :global ngRtt; :if ($sent = 10) do={ :set ngGot $received; :set ngRtt $"avg-rtt" } }
  :local got $ngGot
  :local poor ($got = 0)
${
  slowMs
    ? `  :if (($got < 8) || ($ngRtt > ${slowMs})) do={ :set poor true }
`
    : ""
}  :if ($poor) do={ :set ngBad ($ngBad + 1); :set ngGood 0 } else={ :set ngGood ($ngGood + 1); :set ngBad 0 }
  :local dist [:tostr [/ip dhcp-client get $c default-route-distance]]
  :if ($dist != "20") do={
    :if (($got = 0) || ($ngBad >= 4)) do={
      :if ([/ping ${BACKUP_CHECK_IP} count=5] >= 4) do={
        /ip dhcp-client set $c default-route-distance=20
        :do { /ip firewall connection remove [find] } on-error={}
        :set ngGood 0
        :log warning "NetGrid: main internet is down or slow, using the backup"
      }
    }
  } else={
    :local back ($ngGood >= ${slowMs ? 15 : 6})
    :if (($got > 0) && ([/ping ${BACKUP_CHECK_IP} count=5] = 0)) do={ :set back true }
    :if ($back) do={
      /ip dhcp-client set $c default-route-distance=1
      :do { /ip firewall connection remove [find] } on-error={}
      :set ngBad 0
      :log info "NetGrid: back on the main internet"
    }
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

export function buildWanFailoverLines(wan2: string | null, slowMs: number | null = null): string[] {
  const port = toWan2Port(wan2);
  if (!port) {
    return [
      guard(
        `:if ([:len [/system scheduler find where name=netgrid-failover]] > 0) do={ /system scheduler remove [find where name=netgrid-failover]; /system script remove [find where name=netgrid-failover]; /ip dhcp-client set [find where interface=ether1] default-route-distance=1; /ip route remove [find where comment~"^netgrid-wan[12]-check"]; /ip firewall filter remove [find where comment~"^netgrid-wan[12]-check"]; /ip firewall nat remove [find where comment="netgrid wan2 masquerade"] }`,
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
    // Recreated if the tenant picks a different port.
    guard(
      `:local f [/ip firewall filter find where comment="netgrid-wan2-check"]; :if ([:len $f] = 0) do={ /ip firewall filter add chain=output dst-address=${BACKUP_CHECK_IP} out-interface=!${port} action=drop comment="netgrid-wan2-check" } else={ :if ([:tostr [/ip firewall filter get $f out-interface]] != "!${port}") do={ /ip firewall filter set $f out-interface=!${port} } }`,
      "backup check rule failed",
    ),
    ...buildScriptInstallLines("netgrid-failover", failoverScript(port, toSlowLimit(slowMs))),
    ...buildSchedulerLines("netgrid-failover", "20s", "netgrid-failover"),
  ];
}
