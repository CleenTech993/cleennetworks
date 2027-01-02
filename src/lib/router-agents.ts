// RouterOS scripts that run on the router on a timer: the heartbeat and the fast voucher refresh.
// They used to be written out twice (once in the provisioning script, once in the sync script), so a
// fix to one never reached the other. Both now come from here. Pure functions (no env / DB access).

import type { RosVersion } from "./router-provisioning";
import { buildSchedulerLines, buildScriptInstallLines } from "./routeros-script";

// Plain "$" (not "\$"): inside a braced script source that is how RouterOS wants variables written.
const HEARTBEAT_SCRIPT = `
:global ngLat; :global ngLoss; :global ngJit; :global ngDns;
:local r [/system resource get];
:local cpu ($r->"cpu-load");
:local mf (($r->"free-memory")/1048576);
:local mt (($r->"total-memory")/1048576);
:local up ($r->"uptime");
:local ver ($r->"version");
:local board ($r->"board-name");
:local arch ($r->"architecture-name");
:local hf 0; :do { :set hf (([/system resource get free-hdd-space])/1048576) } on-error={};
:local wan ""; :do { :set wan [/ip address get [find interface=ether1] address] } on-error={};
:if ($wan = "") do={ :do { :set wan [/ip address get [find dynamic=yes and disabled=no] address] } on-error={} };
:local lan ""; :do { :set lan [/ip address get [find interface=netgrid-lan] address] } on-error={};
:local volt 0; :do { :set volt [/system health get voltage] } on-error={};
:local temp 0; :do { :set temp [/system health get temperature] } on-error={};
:local mac ""; :do { :set mac [/interface ethernet get ether1 mac-address] } on-error={};
:if ($mac = "") do={ :do { :set mac [/interface bridge get [find name=netgrid-lan] mac-address] } on-error={} };
:local umac ""; :do { :local gw [/ip route get [find dst-address="0.0.0.0/0" active=yes] gateway]; :if ($gw != "") do={ :set umac [/ip arp get [find address=$gw] mac-address] } } on-error={};
:local hc 0; :do { :set hc [:len [/ip hotspot active find]] } on-error={};
:local pc 0; :do { :set pc [:len [/ppp active find where service=pppoe]] } on-error={};
:local wc 0; :do { :set wc [:len [/interface wireless registration-table find]] } on-error={};
:if ($wc = 0) do={ :do { :set wc [:len [/interface wifi registration-table find]] } on-error={} };
:local wl ""; :do { :if ([:len [/system scheduler find where name=netgrid-failover]] > 0) do={ :set wl "main"; :if ([:tostr [/ip dhcp-client get [find interface=ether1] default-route-distance]] = "20") do={ :set wl "backup" } } } on-error={};
:local d ("cpu=" . $cpu . "&mem-free=" . $mf . "&mem-total=" . $mt . "&hdd-free=" . $hf . "&uptime=" . $up . "&temp=" . $temp . "&voltage=" . $volt . "&version=" . $ver . "&board=" . $board . "&arch=" . $arch . "&wan-ip=" . $wan . "&lan-ip=" . $lan . "&mac=" . $mac . "&uplink-mac=" . $umac . "&hotspot-clients=" . $hc . "&pppoe-clients=" . $pc . "&wireless-clients=" . $wc . "&latency=" . $ngLat . "&loss=" . $ngLoss . "&jitter=" . $ngJit . "&dns=" . $ngDns . "&wan-link=" . $wl);
:do {
  /tool fetch url="__URL__" http-method=post http-data=$d mode=https keep-result=no
} on-error={ :log warning "NetGrid: heartbeat failed" }
`;

// Internet quality. The heartbeat reads these globals, so they are only replaced once all five pings
// have finished; resetting them first could send a blank sample.
const WAN_SCRIPT = `
/tool flood-ping 8.8.8.8 count=5 do={
  :global ngLat; :global ngLoss;
  :if ($sent = 5) do={
    :set ngLoss ((5 - $received) * 20);
    :if ($received > 0) do={ :set ngLat $"avg-rtt" } else={ :set ngLat "" };
  }
}
:global ngDns; :local ok 0; :do { :resolve google.com; :set ok 1 } on-error={}; :set ngDns $ok
`;

export function buildWanScriptLines(): string[] {
  return buildScriptInstallLines("netgrid-wan", WAN_SCRIPT);
}

const HTTPS_URL = /^https:\/\/[A-Za-z0-9.-]+(:\d+)?\/api\/public\/router\/[A-Za-z0-9/_?=&-]+$/;

/** Heartbeat script + its 1 minute scheduler; rewritten on the router only when its text changes. */
export function buildHeartbeatLines(callbackUrl: string, ros: RosVersion = 6): string[] {
  if (!HTTPS_URL.test(callbackUrl)) return [];
  // RouterOS 7 may have only one of the wireless menus. Naming a missing menu stops the whole
  // script from loading, so on 7 each is parsed at run time, where the error can be caught.
  const script =
    ros === 7
      ? HEARTBEAT_SCRIPT.replace(
          /\[:len \[\/interface (wireless|wifi) registration-table find\]\]/g,
          (_, menu) => `[[:parse ":return [:len [/interface ${menu} registration-table find]]"]]`,
        )
      : HEARTBEAT_SCRIPT;
  const source = script
    .replace("__URL__", callbackUrl)
    .split("\n")
    .filter((line) => line.length > 0)
    .join("\n");
  return [
    ...buildScriptInstallLines("netgrid-heartbeat", `\n${source}\n`),
    ...buildSchedulerLines("netgrid-heartbeat", "1m", "netgrid-heartbeat"),
  ];
}

/**
 * Fast voucher refresh (every 10 seconds).
 *
 *  - It sends the fingerprint of the last list it applied (`h=`). When nothing changed the platform
 *    answers with a one-line script, so the router does no work and writes no configuration. Before,
 *    every 10 seconds it re-checked every voucher user on the router.
 *  - A run is skipped while a previous run is still going (slow link), instead of two runs importing
 *    the same file at the same time.
 */
const VOUCHER_SYNC_SCRIPT = `
:global ngVHash
:local ngJobs 0
:do { :set ngJobs [:len [/system script job find where script="netgrid-voucher-sync"]] } on-error={}
:if ($ngJobs <= 1) do={
  :do {
    /tool fetch url=("__URL__&h=" . ("" . $ngVHash)) dst-path=netgrid-vouchers.rsc mode=https
    :delay 1s
    /import file-name=netgrid-vouchers.rsc verbose=no
    :do { /file remove [find name=netgrid-vouchers.rsc] } on-error={}
  } on-error={ :log warning "NetGrid: voucher refresh failed" }
}
`;

export function buildVoucherSyncLines(voucherSyncUrl: string): string[] {
  if (!HTTPS_URL.test(voucherSyncUrl) || !voucherSyncUrl.includes("?")) return [];
  const source = VOUCHER_SYNC_SCRIPT.replace("__URL__", voucherSyncUrl);
  return [
    ...buildScriptInstallLines("netgrid-voucher-sync", source),
    ...buildSchedulerLines("netgrid-voucher-sync", "10s", "netgrid-voucher-sync"),
  ];
}
