// The RouterOS auto-config script a router downloads and imports when it is provisioned.
// Pure (no env / DB access) so it can be unit-tested. Works on RouterOS 6 and 7.
//
// Design rules (they are why the old script made routers unstable):
//  - Re-running must NOT disturb a live router. The old script removed the hotspot server, the PPPoE
//    server, the DHCP server and the address pools first, which signs out every customer, and it moved
//    the LAN ports out of and back into the bridge. Now every item is created only when it is missing.
//  - Anything that is written to the router's configuration on a timer is written only when it differs
//    (see routeros-script.ts). Constant configuration writes are what a power cut then interrupts.
//  - Files the hotspot needs after a reboot live inside flash/ on routers that have a flash folder.
//  - Only syntax that exists in both RouterOS 6 and 7 (no ping "as-value", no v7-only commands).

import { buildChainAgentLines } from "./router-chain";
import { buildHeartbeatLines, buildWanScriptLines, buildVoucherSyncLines } from "./router-agents";
import type { RosVersion } from "./router-provisioning";
import {
  buildBootSyncLines,
  buildSchedulerLines,
  buildScriptInstallLines,
} from "./routeros-script";
import { routerosInstallLoginPage, ROUTEROS_PICK_HTML_DIR } from "./hotspot-login.server";

export type RscInput = {
  tenantName: string;
  portalUrl: string;
  callbackUrl: string;
  interfacesUrl: string;
  syncUrl: string;
  voucherSyncUrl: string;
  chainUrl: string;
  loginUrl: string;
  marker: string;
  /** Defaults to 6. */
  ros?: RosVersion;
  /** Backup internet port; it must not join the customer bridge. */
  wan2?: string | null;
};

const IFACES_SCRIPT = (url: string) => `
:local d "";
:foreach i in=[/interface find] do={
  :local x [/interface get $i];
  :set d ($d . ($x->"name") . "|" . ($x->"running") . "|" . ($x->"disabled") . "|" . ($x->"rx-byte") . "|" . ($x->"tx-byte") . "|" . ($x->"rx-error") . "|" . ($x->"tx-error") . "|" . ($x->"rx-drop") . "|" . ($x->"tx-drop") . ";")
}
:do { /tool fetch url="${url}" http-method=post http-data=$d mode=https keep-result=no } on-error={ :log warning "NetGrid: interface push failed" }
`;

// RouterOS 7 runs a verbose import one line at a time, which loses :local values between lines.
const SYNC_SCRIPT = (url: string, ros: RosVersion) => `
:do {
  /tool fetch url="${url}" dst-path=netgrid-sync.rsc mode=https
  :delay 2s
  /import file-name=netgrid-sync.rsc verbose=${ros === 7 ? "no" : "yes"}
} on-error={ :log warning "NetGrid: user sync failed" }
`;

/** `add` an item unless one matching `find` already exists. `menu` must already be the current menu. */
const addIfMissing = (find: string, add: string, failure: string) =>
  `:do { :if ([:len [find ${find}]] = 0) do={ add ${add} } } on-error={ :log warning "${failure}" }`;

export function buildRsc(p: RscInput): string {
  const ros = p.ros ?? 6;
  const portalHost = new URL(p.portalUrl).host;
  return `# NetGrid auto-config for ${p.tenantName}
# Layout: ether1 = Internet (WAN, DHCP client). ether2-ether5 + Wi-Fi (wlan/wifi) = customer LAN bridge
# running Hotspot (10.5.50.0/24) and PPPoE server (10.10.0.0/24). RouterOS 6 and 7.
# Safe to re-run: items that already exist are kept, so customers stay connected.
:log info "NetGrid: applying auto-config"

# --- WAN: ether1 gets internet via DHCP ---
/ip dhcp-client
:if ([:len [find interface=ether1]] = 0) do={ add interface=ether1 disabled=no add-default-route=yes use-peer-dns=no comment=netgrid }

# --- DNS ---
/ip dns set servers=8.8.8.8,1.1.1.1 allow-remote-requests=yes

# --- LAN bridge (the ports join it at the very end of this script) ---
/interface bridge
:if ([:len [find name=netgrid-lan]] = 0) do={ add name=netgrid-lan comment="NetGrid customer LAN" }

# --- Addresses ---
/ip address
${addIfMissing('where address="10.5.50.1/24" interface=netgrid-lan', "address=10.5.50.1/24 interface=netgrid-lan comment=netgrid", "NetGrid: LAN address failed")}

# --- Pools ---
/ip pool
${addIfMissing("where name=netgrid-hs-pool", "name=netgrid-hs-pool ranges=10.5.50.10-10.5.50.254", "NetGrid: hotspot address pool failed")}
${addIfMissing("where name=netgrid-pppoe-pool", "name=netgrid-pppoe-pool ranges=10.10.0.2-10.10.0.254", "NetGrid: PPPoE address pool failed")}

# --- DHCP server for hotspot clients ---
/ip dhcp-server
${addIfMissing("where name=netgrid-dhcp", "name=netgrid-dhcp interface=netgrid-lan address-pool=netgrid-hs-pool lease-time=1h disabled=no", "NetGrid: DHCP server failed")}
/ip dhcp-server network
${addIfMissing('where address="10.5.50.0/24"', "address=10.5.50.0/24 gateway=10.5.50.1 dns-server=10.5.50.1 comment=netgrid", "NetGrid: DHCP network failed")}

# --- NAT: share internet from ether1 ---
/ip firewall nat
${addIfMissing('where comment="netgrid masquerade"', 'chain=srcnat out-interface=ether1 action=masquerade comment="netgrid masquerade"', "NetGrid: internet sharing (NAT) failed")}

# --- Hotspot ---${ROUTEROS_PICK_HTML_DIR}/ip hotspot profile
${addIfMissing("where name=netgrid-hsprof", "name=netgrid-hsprof hotspot-address=10.5.50.1 dns-name=hotspot.netgrid login-by=http-chap,http-pap,mac-cookie html-directory=$ngDir", "NetGrid: hotspot profile failed")}
/ip hotspot
# Keep authorized hotspot clients online; individual voucher expiry is enforced separately.
${addIfMissing("where name=netgrid-hs", "name=netgrid-hs interface=netgrid-lan address-pool=netgrid-hs-pool profile=netgrid-hsprof idle-timeout=none login-timeout=15m keepalive-timeout=none disabled=no", "NetGrid: hotspot server failed")}
/ip hotspot user profile
# RouterOS gives new profiles a 2 minute keepalive: a phone whose screen is off for 2 minutes would be
# signed out. Created with the timeouts off from the start (the sync keeps them off).
${addIfMissing("where name=netgrid-d1", "name=netgrid-d1 shared-users=1 idle-timeout=none keepalive-timeout=none session-timeout=0s", "NetGrid: hotspot user profile failed")}

/ip hotspot walled-garden
:do { remove [find comment=netgrid] } on-error={}
:do { add dst-host=${portalHost} comment=netgrid } on-error={ :log warning "NetGrid: walled-garden entry failed" }
:do { add dst-host=*.safaricom.co.ke comment=netgrid } on-error={ :log warning "NetGrid: walled-garden entry failed" }
/ip hotspot walled-garden ip
:do { remove [find comment=netgrid] } on-error={}
# dst-host is resolved when added; if the WAN is not up yet, the sync job re-adds it later.
:do { add action=accept dst-host=${portalHost} comment=netgrid } on-error={ :log warning "NetGrid: portal walled-garden entry deferred (no DNS yet)" }

# --- PPPoE server ---
/ppp profile
${addIfMissing("where name=netgrid-pppoe", "name=netgrid-pppoe local-address=10.10.0.1 remote-address=netgrid-pppoe-pool dns-server=8.8.8.8,1.1.1.1 only-one=yes", "NetGrid: PPPoE profile failed")}
/interface pppoe-server server
${addIfMissing("where service-name=netgrid", "service-name=netgrid interface=netgrid-lan default-profile=netgrid-pppoe authentication=pap,chap,mschap2 one-session-per-host=yes disabled=no", "NetGrid: PPPoE server failed")}
/ip firewall nat
${addIfMissing('where comment="netgrid pppoe"', 'chain=srcnat src-address=10.10.0.0/24 out-interface=ether1 action=masquerade comment="netgrid pppoe"', "NetGrid: PPPoE internet sharing (NAT) failed")}

:log info "NetGrid: network, NAT, hotspot and PPPoE configured"

# --- Scripts and schedulers ---
# Each is written only when it is missing or its text/interval changed, so running this again (or the
# sync every 5 minutes) does not rewrite the router's configuration.
${buildWanScriptLines().join("\n")}
${buildScriptInstallLines("netgrid-ifaces", IFACES_SCRIPT(p.interfacesUrl)).join("\n")}
${buildScriptInstallLines("netgrid-sync", SYNC_SCRIPT(p.syncUrl, ros)).join("\n")}
${buildHeartbeatLines(p.callbackUrl, ros).join("\n")}
${buildVoucherSyncLines(p.voucherSyncUrl).join("\n")}
${buildSchedulerLines("netgrid-wan", "1m", "netgrid-wan").join("\n")}
${buildSchedulerLines("netgrid-ifaces", "5m", "netgrid-ifaces").join("\n")}
${buildSchedulerLines("netgrid-sync", "5m", "netgrid-sync").join("\n")}
# After a power cut the router syncs again 45 seconds after it boots instead of waiting for the timer.
${buildBootSyncLines().join("\n")}

${buildChainAgentLines(p.chainUrl).join("\n")}

# --- LAN ports join the hotspot bridge LAST ---
# Moving the port you are connected through (cable, Wi-Fi or MAC-Winbox) into a new bridge can cut
# your session, and a cut session ends a running /import. Everything above is already applied by now,
# so even if this is the point where the connection drops, the router is fully configured.
# A port that is already in the bridge is left alone (removing and re-adding it would drop its link).
:log info "NetGrid: moving LAN ports into the hotspot bridge"
:foreach p in={${["ether2", "ether3", "ether4", "ether5", "wlan1", "wlan2", "wifi1", "wifi2"]
    .filter((name) => name !== p.wan2)
    .map((name) => `"${name}"`)
    .join(";")}} do={
  :do {
    :if ([:len [/interface find where name=$p]] > 0) do={
      :if ([:len [/interface bridge port find where interface=$p bridge=netgrid-lan]] = 0) do={
        /interface bridge port remove [find interface=$p]
        /interface bridge port add bridge=netgrid-lan interface=$p
      }
    }
  } on-error={}
}

# --- Hotspot login page (optional, last) ---
# Everything customers need is configured and the ports are connected by now. Downloading the page
# can be slow when the internet is not up yet, so it must never hold the rest up; the sync job
# installs it later if this attempt does not succeed.
${routerosInstallLoginPage({ loginUrl: p.loginUrl, marker: p.marker })}
:log info "NetGrid: auto-config complete"
:do {
  /tool fetch url="${p.syncUrl}" dst-path=netgrid-sync.rsc mode=https
  :delay 2s
  /import file-name=netgrid-sync.rsc verbose=${ros === 7 ? "no" : "yes"}
} on-error={ :log warning "NetGrid: initial sync failed" }
:put "NetGrid auto-config applied. Portal: ${p.portalUrl}"
`;
}
