// Customer device management helpers. Pure functions (no env / DB access) so they are unit-testable.
//
// How the pieces fit together:
//   * One package = one device. Each hotspot voucher is a router "hotspot user" in a profile with
//     shared-users=<device_limit>, so a code can never be online on more devices than allowed at
//     once. When the limit is 1 the user is also pinned to a single MAC (vouchers.bound_mac), so
//     the code cannot be moved to another device later either.
//   * No tethering / phone-to-phone hotspot. A phone that shares its connection forwards the
//     packets of the devices behind it, and forwarding lowers the IP TTL by 1. The router sets
//     TTL=1 on everything it sends to customers: the phone itself still accepts such packets, but
//     it cannot forward them, so devices behind it get nothing. Separately, traffic arriving with
//     TTL 63/127 (a 64/128 device one hop further away) puts the sender on an address list that
//     the device report uses to flag "tethering suspected".
//   * Every minute the router reports the devices on the hotspot to the platform.

import { isUsableMac, normalizeMac } from "./tv";
import { parseRouterOsDuration } from "./router-health";
import { routerOsRateLimit } from "./routeros-rate-limit";
<<<<<<< HEAD
import {
  buildHotspotMacLoginLines,
  buildMacUserLines,
  buildManagedBlockLines,
  buildNameSet,
  buildSchedulerLines,
  buildScriptInstallLines,
} from "./routeros-script";
=======
>>>>>>> 6aeffd16cee102d6a0e568c65a10f345a007c1ca

export { normalizeMac, isUsableMac };

/** Voucher codes are also the router-side username/password, so they must be script-safe. */
export const SAFE_CODE = /^[A-Za-z0-9._@-]{1,64}$/;

export const TETHER_LIST = "netgrid-tether";
export const BLOCK_COMMENT = "netgrid-block";
export const MAX_DEVICES_PER_REPORT = 300;
export const MAX_DEVICE_LIMIT = 10;
export const HOTSPOT_PACKAGE_KINDS = ["hotspot", "voucher", "hotspot_tv"] as const;

export function isHotspotPackageKind(kind: string): boolean {
  return (HOTSPOT_PACKAGE_KINDS as readonly string[]).includes(kind);
}

/** packages.device_limit (default 1). Missing/invalid values fall back to 1; capped at 10. */
export function deviceLimitOf(pkg: { device_limit: number | null } | null | undefined): number {
  const n = Math.trunc(Number(pkg?.device_limit ?? 1));
  return Number.isFinite(n) ? Math.min(MAX_DEVICE_LIMIT, Math.max(1, n)) : 1;
}

export const userProfileName = (limit: number) => `netgrid-d${limit}`;

/**
 * May an already-redeemed voucher be presented to the portal again? A one-device plan only by the
 * device that redeemed it (matched by MAC); a multi-device plan by any device, because the router
 * enforces the device limit (shared-users). Never lets a different device take over a one-device code.
 */
export function canResumeVoucher(
  limit: number,
  mac: string | null,
  usedByMac: string | null | undefined,
): boolean {
  if (limit > 1) return true;
  return !!mac && !!usedByMac && mac === usedByMac;
}

// ---------------------------------------------------------------------------------------------
// Router -> platform: device report
// ---------------------------------------------------------------------------------------------

export interface DeviceRecord {
  mac: string;
  ip: string | null;
  hostname: string | null;
  /** Hotspot username (voucher code) of the active session on this device, if any. */
  user: string | null;
  authorized: boolean;
  tether: boolean;
  bytesIn: string | null;
  bytesOut: string | null;
  activeUptimeSeconds: number | null;
}

function cleanIp(raw: string | undefined): string | null {
  const v = (raw ?? "").trim();
  if (!/^(?:\d{1,3}\.){3}\d{1,3}$/.test(v)) return null;
  return v.split(".").every((o) => Number(o) <= 255) ? v : null;
}

function cleanHostname(raw: string | undefined): string | null {
  const v = (raw ?? "")
    .replace(/[^\w .-]/g, "")
    .trim()
    .slice(0, 64);
  return v || null;
}

/**
 * Parses the body pushed by the router: records separated by ";" (or newlines), fields by "|":
 *   mac|ip|hostname|user|authorized|tether|bytes-in|bytes-out|active-session-uptime
 * Everything comes from a device on the customer's LAN (hostnames are chosen by the customer),
 * so every field is validated and anything malformed is dropped.
 */
export function parseDeviceReport(body: string): DeviceRecord[] {
  const out: DeviceRecord[] = [];
  const seen = new Set<string>();
  for (const rec of body.split(/;|\r?\n/)) {
    if (out.length >= MAX_DEVICES_PER_REPORT) break;
    const parts = rec.trim().split("|");
    if (parts.length !== 6 && parts.length !== 8 && parts.length !== 9) continue;
    const mac = normalizeMac(parts[0] ?? "");
    if (!mac || seen.has(mac)) continue;
    seen.add(mac);
    const user = (parts[3] ?? "").trim();
    const bytesIn = (parts[6] ?? "").trim();
    const bytesOut = (parts[7] ?? "").trim();
    const activeUptimeSeconds = parts.length === 9 ? parseRouterOsDuration(parts[8]) : null;
    const trafficValid =
      parts.length >= 8 &&
      /^\d{1,19}$/.test(bytesIn) &&
      /^\d{1,19}$/.test(bytesOut) &&
      BigInt(bytesIn) <= 9_223_372_036_854_775_807n &&
      BigInt(bytesOut) <= 9_223_372_036_854_775_807n;
    if (parts.length >= 8 && !trafficValid) continue;
    out.push({
      mac,
      ip: cleanIp(parts[1]),
      hostname: cleanHostname(parts[2]),
      user: SAFE_CODE.test(user) ? user : null,
      authorized: (parts[4] ?? "").trim() === "true",
      tether: (parts[5] ?? "").trim() === "1",
      bytesIn: trafficValid ? bytesIn : null,
      bytesOut: trafficValid ? bytesOut : null,
      activeUptimeSeconds:
        activeUptimeSeconds != null && activeUptimeSeconds <= 31_536_000
          ? activeUptimeSeconds
          : null,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Platform -> router: sync script pieces
// ---------------------------------------------------------------------------------------------

export interface SyncVoucher {
  code: string;
  bound_mac: string | null;
  /** From the voucher's package (packages.device_limit). */
  limit: number;
  download_kbps?: number | null;
  upload_kbps?: number | null;
}

interface HotspotProfile {
  name: string;
  limit: number;
  rateLimit: string | null;
  downloadKbps: number;
  uploadKbps: number;
}

function normalizedSpeed(kbps: number | null | undefined): number {
  return kbps != null && Number.isFinite(kbps) && kbps > 0 ? Math.round(kbps) : 0;
}

function hotspotProfile(limit: number, downloadKbps: number, uploadKbps: number): HotspotProfile {
  const rateLimit = routerOsRateLimit(downloadKbps, uploadKbps);
  const suffix = rateLimit ? `-s${uploadKbps}-${downloadKbps}` : "";
  return {
    name: `${userProfileName(limit)}${suffix}`,
    limit,
    rateLimit,
    downloadKbps,
    uploadKbps,
  };
}

function hotspotProfileForVoucher(voucher: SyncVoucher): HotspotProfile {
  return hotspotProfile(
    voucher.limit,
    normalizedSpeed(voucher.download_kbps),
    normalizedSpeed(voucher.upload_kbps),
  );
}

function stricterCap(a: number, b: number): number {
  if (!a) return b;
  if (!b) return a;
  return Math.min(a, b);
}

function hotspotMacProfiles(vouchers: SyncVoucher[]): Map<string, HotspotProfile> {
  const profiles = new Map<string, HotspotProfile>();
  for (const voucher of vouchers) {
    const mac = voucher.bound_mac;
    if (!SAFE_CODE.test(voucher.code) || voucher.limit !== 1 || !mac || !isUsableMac(mac)) {
      continue;
    }
    const profile = hotspotProfileForVoucher(voucher);
    const existing = profiles.get(mac);
    profiles.set(
      mac,
      existing
        ? hotspotProfile(
            1,
            stricterCap(existing.downloadKbps, profile.downloadKbps),
            stricterCap(existing.uploadKbps, profile.uploadKbps),
          )
        : profile,
    );
  }
  return profiles;
}

function hotspotProfiles(vouchers: SyncVoucher[], includeDefault: boolean): HotspotProfile[] {
  const profiles = new Map<string, HotspotProfile>();
  if (includeDefault) profiles.set(userProfileName(1), hotspotProfile(1, 0, 0));
  for (const voucher of vouchers) {
    const profile = hotspotProfileForVoucher(voucher);
    profiles.set(profile.name, profile);
  }
  for (const profile of hotspotMacProfiles(vouchers).values()) {
    profiles.set(profile.name, profile);
  }
  return [...profiles.values()];
}

<<<<<<< HEAD
// True when a time property is anything other than "none" (an unset one reads back as nil, i.e. "").
const notNone = (prop: string) =>
  `((("" . [get $ngP ${prop}]) != "none") && (("" . [get $ngP ${prop}]) != ""))`;

/**
 * Creates each hotspot user profile when missing and rewrites it ONLY when it differs from what is wanted.
 * Voucher refresh runs every 10 seconds; an unconditional `set` here was a configuration write per profile
 * per run, even though nothing had changed. No session timeouts: voucher expiry is enforced from the database.
 */
function buildHotspotProfileLines(profiles: HotspotProfile[]): string[] {
  const lines = [
    "/ip hotspot user profile",
    `:do { :local ngP [find where name=default]; :if (${notNone("idle-timeout")} || ${notNone("keepalive-timeout")}) do={ set $ngP idle-timeout=none keepalive-timeout=none session-timeout=0s } } on-error={ :log warning "NetGrid: default hotspot user profile timeout could not be disabled" }`,
  ];
  for (const profile of profiles) {
    const rateLimit = profile.rateLimit ? ` rate-limit="${profile.rateLimit}"` : "";
    const wantRate = profile.rateLimit ?? "";
    const values = `shared-users=${profile.limit}${rateLimit} idle-timeout=none keepalive-timeout=none session-timeout=0s`;
    lines.push(
      `:do { :local ngP [find where name=${profile.name}]; :if ([:len $ngP] = 0) do={ add name=${profile.name} ${values} } else={ :if (((("" . [get $ngP shared-users]) != "${profile.limit}") || (("" . [get $ngP rate-limit]) != "${wantRate}")) || ${notNone("idle-timeout")} || ${notNone("keepalive-timeout")}) do={ set $ngP ${values} } } } on-error={ :log warning "NetGrid: hotspot profile ${profile.name} could not be applied" }`,
=======
function buildHotspotProfileLines(profiles: HotspotProfile[]): string[] {
  const lines = [
    "/ip hotspot user profile",
    ':do { set [find where name=default] idle-timeout=none keepalive-timeout=none session-timeout=0s } on-error={ :log warning "NetGrid: default hotspot user profile timeout could not be disabled" }',
  ];
  for (const profile of profiles) {
    const rateLimit = profile.rateLimit ? ` rate-limit="${profile.rateLimit}"` : "";
    lines.push(
      `:do { :if ([:len [find name=${profile.name}]] = 0) do={ add name=${profile.name} shared-users=${profile.limit}${rateLimit} idle-timeout=none keepalive-timeout=none session-timeout=0s } else={ set [find name=${profile.name}] shared-users=${profile.limit}${rateLimit} idle-timeout=none keepalive-timeout=none session-timeout=0s } } on-error={ :log warning "NetGrid: hotspot profile ${profile.name} could not be applied" }`,
>>>>>>> 6aeffd16cee102d6a0e568c65a10f345a007c1ca
    );
  }
  return lines;
}

function buildHotspotMacAuthLines(profiles: Map<string, HotspotProfile>): string[] {
  const macs = [...profiles.keys()];
<<<<<<< HEAD
  const wanted = buildNameSet("ngMacWanted", macs);
  const lines = [
    "/ip hotspot user",
    ...wanted.lines,
    `:foreach ngUser in=[find where comment="netgrid-mac-voucher"] do={ :local ngMac [get $ngUser name]; :local ngKey (",". $ngMac . ","); :if (${wanted.missingFrom("ngKey")}) do={ :do { /ip hotspot active remove [find where user=$ngMac] } on-error={}; :do { /ip hotspot cookie remove [find where user=$ngMac] } on-error={}; remove $ngUser } }`,
  ];
  if (!macs.length) return lines;

  // Only written when the hotspot profile is not already set up for MAC login.
  lines.unshift(...buildHotspotMacLoginLines("NetGrid: MAC reconnect authentication could not be enabled"));
  for (const [mac, profile] of profiles) {
    lines.push(
      buildMacUserLines({
        mac,
        profile: profile.name,
        comment: "netgrid-mac-voucher",
        conflictLog: "NetGrid: MAC reconnect user conflicts with an existing hotspot user",
        failureLog: "NetGrid: MAC reconnect user could not be added or updated",
      }),
=======
  const macList = macs.length ? macs.join(",") : "#";
  const lines = [
    "/ip hotspot user",
    `:local ngCurrentMacUsers [:toarray "${macList}"]`,
    ':foreach ngUser in=[find where comment="netgrid-mac-voucher"] do={ :local ngMac [get $ngUser name]; :if ([:typeof [:find $ngCurrentMacUsers $ngMac]] = "nil") do={ :do { /ip hotspot active remove [find where user=$ngMac] } on-error={}; :do { /ip hotspot cookie remove [find where user=$ngMac] } on-error={}; remove $ngUser } }',
  ];
  if (!macs.length) return lines;

  lines.unshift(
    ':do { /ip hotspot profile set [find name=netgrid-hsprof] login-by=http-chap,http-pap,mac-cookie,mac mac-auth-mode=mac-as-username mac-auth-password="" } on-error={ :log warning "NetGrid: MAC reconnect authentication could not be enabled" }',
  );
  for (const [mac, profile] of profiles) {
    const user = `[find where name="${mac}" comment="netgrid-mac-voucher"]`;
    lines.push(
      `:if ([:len ${user}] > 0) do={ :if ([get ${user} profile] != ${profile.name}) do={ :do { /ip hotspot active remove [find where user="${mac}"] } on-error={} }; :do { set ${user} password="" server=netgrid-hs profile=${profile.name} mac-address=${mac} } on-error={ :log warning "NetGrid: MAC reconnect user could not be updated" } } else={ :if ([:len [find where name="${mac}"]] = 0) do={ :do { add name="${mac}" password="" server=netgrid-hs profile=${profile.name} mac-address=${mac} comment="netgrid-mac-voucher" } on-error={ :log warning "NetGrid: MAC reconnect user could not be added" } } else={ :log warning "NetGrid: MAC reconnect user conflicts with an existing hotspot user" } }`,
>>>>>>> 6aeffd16cee102d6a0e568c65a10f345a007c1ca
    );
  }
  return lines;
}

<<<<<<< HEAD
/**
 * Removes (and signs out) hotspot users that are no longer valid.
 *
 * The list of valid codes goes to the router as chunked, comma delimited strings. It used to be ONE
 * `:toarray "a,b,c,..."`: RouterOS 6 cuts a string/array at 4096 bytes, so with a few hundred vouchers
 * everything after the cut looked "no longer valid" and those customers were signed out. Matching on
 * ",<code>," also means a numeric looking code can never fail to match because of how RouterOS types it.
 */
function buildExpiredVoucherCleanupLines(vouchers: SyncVoucher[]): string[] {
  const validCodes = vouchers.filter((v) => SAFE_CODE.test(v.code)).map((v) => v.code);
  const valid = buildNameSet("ngVouchers", validCodes);
  return [
    ...valid.lines,
    "/ip hotspot active",
    `:foreach ngActive in=[find] do={ :local ngCode [get $ngActive user]; :local ngKey (",". $ngCode . ","); :if ([:len [/ip hotspot user find where name=$ngCode comment="netgrid-voucher"]] > 0) do={ :if (${valid.missingFrom("ngKey")}) do={ remove $ngActive } } }`,
    "/ip hotspot user",
    `:foreach ngUser in=[find where comment="netgrid-voucher"] do={ :local ngCode [get $ngUser name]; :local ngKey (",". $ngCode . ","); :if (${valid.missingFrom("ngKey")}) do={ :do { /ip hotspot active remove [find where user=$ngCode] } on-error={}; :do { /ip hotspot cookie remove [find where user=$ngCode] } on-error={}; remove $ngUser } }`,
  ];
}

/**
 * Adds the voucher user when missing; otherwise rewrites it ONLY when the profile, password or pinned
 * device differs. (It used to `set` every user on every refresh: with a few hundred vouchers that is
 * hundreds of configuration writes every 10 seconds.) A changed profile also drops the live session so
 * the customer reconnects under the new package.
 */
function buildHotspotVoucherUserLines(voucher: SyncVoucher): string[] {
  const profile = hotspotProfileForVoucher(voucher).name;
  const code = voucher.code;
  const pinned =
    voucher.limit === 1 && voucher.bound_mac && isUsableMac(voucher.bound_mac)
      ? voucher.bound_mac
      : null;
  const mac = pinned ? ` mac-address=${pinned}` : "";
  const macChanged = pinned ? ` || (("" . [get $ngU mac-address]) != "${pinned}")` : "";
  return [
    `:do { :local ngU [find where name="${code}" comment="netgrid-voucher" server=netgrid-hs]; :if ([:len $ngU] = 0) do={ add name="${code}" password="${code}" server=netgrid-hs profile=${profile}${mac} comment="netgrid-voucher" } else={ :if (("" . [get $ngU profile]) != "${profile}") do={ :do { /ip hotspot active remove [find where user="${code}"] } on-error={}; set $ngU profile=${profile} }; :if ((("" . [get $ngU password]) != "${code}")${macChanged}) do={ set $ngU password="${code}"${mac} } } } on-error={ :log warning "NetGrid: voucher user ${code} could not be added or updated" }`,
    `:do { :local ngGlobalUsers [find where name="${code}" comment="netgrid-voucher" server=all]; :if ([:len $ngGlobalUsers] > 0) do={ remove $ngGlobalUsers } } on-error={ :log warning "NetGrid: duplicate global voucher user ${code} could not be removed" }`,
=======
function buildExpiredVoucherCleanupLines(vouchers: SyncVoucher[]): string[] {
  const validCodes = vouchers.filter((v) => SAFE_CODE.test(v.code)).map((v) => v.code);
  const codeList = validCodes.length ? validCodes.join(",") : "#";
  return [
    `:local ngCurrentVouchers [:toarray "${codeList}"]`,
    "/ip hotspot active",
    ':foreach ngActive in=[find] do={ :local ngCode [get $ngActive user]; :if ([:len [/ip hotspot user find where name=$ngCode comment="netgrid-voucher"]] > 0) do={ :if ([:typeof [:find $ngCurrentVouchers $ngCode]] = "nil") do={ remove $ngActive } } }',
    "/ip hotspot user",
    ':foreach ngUser in=[find where comment="netgrid-voucher"] do={ :local ngCode [get $ngUser name]; :if ([:typeof [:find $ngCurrentVouchers $ngCode]] = "nil") do={ :do { /ip hotspot active remove [find where user=$ngCode] } on-error={}; :do { /ip hotspot cookie remove [find where user=$ngCode] } on-error={}; remove $ngUser } }',
  ];
}

function buildHotspotVoucherUserLines(voucher: SyncVoucher): string[] {
  const profile = hotspotProfileForVoucher(voucher).name;
  const mac =
    voucher.limit === 1 && voucher.bound_mac && isUsableMac(voucher.bound_mac)
      ? ` mac-address=${voucher.bound_mac}`
      : "";
  const user = `[find where name="${voucher.code}" comment="netgrid-voucher" server=netgrid-hs]`;
  return [
    `:if ([:len ${user}] = 0) do={ :do { add name="${voucher.code}" password="${voucher.code}" server=netgrid-hs profile=${profile}${mac} comment="netgrid-voucher" } on-error={ :log warning "NetGrid: voucher user ${voucher.code} could not be added to netgrid-hs" } }`,
    `:if ([:len ${user}] > 0) do={ :if ([get ${user} profile] != ${profile}) do={ :do { /ip hotspot active remove [find where user="${voucher.code}"] } on-error={} }; :do { set ${user} password="${voucher.code}" server=netgrid-hs profile=${profile}${mac} comment="netgrid-voucher" } on-error={ :log warning "NetGrid: voucher user ${voucher.code} could not be updated" } } else={ :log warning "NetGrid: voucher user ${voucher.code} is missing from netgrid-hs" }`,
    `:do { :local ngGlobalUsers [find where name="${voucher.code}" comment="netgrid-voucher" server=all]; :if ([:len $ngGlobalUsers] > 0) do={ remove $ngGlobalUsers } } on-error={ :log warning "NetGrid: duplicate global voucher user ${voucher.code} could not be removed" }`,
>>>>>>> 6aeffd16cee102d6a0e568c65a10f345a007c1ca
  ];
}

/** Keeps live voucher users in place; only missing users are added during sync. */
export function buildHotspotUserLines(vouchers: SyncVoucher[]): string[] {
  const valid = vouchers.filter((v) => SAFE_CODE.test(v.code));
  const macProfiles = hotspotMacProfiles(valid);

  const lines = [
    ...buildExpiredVoucherCleanupLines(valid),
    ...buildHotspotProfileLines(hotspotProfiles(valid, true)),
  ];
  lines.push("/ip hotspot user");
  for (const v of valid) {
    lines.push(...buildHotspotVoucherUserLines(v));
  }
  lines.push(...buildHotspotMacAuthLines(macProfiles));
  if (valid.length > 0) {
    // Every add above swallows its error, so a router where they all fail (for example no hotspot
    // server called netgrid-hs) would silently refuse every voucher. Compare what we meant to add
    // with what is really there and say so in the router log: /log print where message~"NetGrid"
    lines.push(
      `:do { :local ngWant ${valid.length}; :local ngHave [:len [/ip hotspot user find comment="netgrid-voucher"]]; :if ($ngHave < $ngWant) do={ :log warning ("NetGrid: only " . $ngHave . " of " . $ngWant . " voucher users were added. Check that hotspot server netgrid-hs and the netgrid-d* user profiles exist.") } } on-error={}`,
    );
  }
  return lines;
}

/** Refreshes managed hotspot users without rebuilding the full list on the fast schedule. */
export function buildHotspotVoucherRefreshLines(vouchers: SyncVoucher[]): string[] {
  const valid = vouchers.filter((v) => SAFE_CODE.test(v.code));
  const macProfiles = hotspotMacProfiles(valid);
  const lines = [
    ...buildExpiredVoucherCleanupLines(valid),
    ...buildHotspotProfileLines(hotspotProfiles(valid, false)),
  ];

  lines.push("/ip hotspot user");
  for (const voucher of valid) {
    lines.push(...buildHotspotVoucherUserLines(voucher));
  }
  lines.push(...buildHotspotMacAuthLines(macProfiles));
  return lines;
}

/** Disconnects active voucher sessions before removing the tenant's managed hotspot users. */
export function buildHotspotSuspendLines(): string[] {
  return [
    "/ip hotspot user",
    ':foreach u in=[find where comment="netgrid-voucher"] do={ :local n [get $u name]; :do { /ip hotspot active remove [find where user=$n] } on-error={}; :do { /ip hotspot cookie remove [find where user=$n] } on-error={} }',
    ':do { remove [find where comment="netgrid-voucher"] } on-error={}',
  ];
}

/** Blocks common explicit customer SSH/VPN egress on NetGrid's managed customer subnets. */
export function buildCustomerEgressFilterLines(): string[] {
  const subnets = [
    { name: "hotspot", address: "10.5.50.0/24" },
    { name: "pppoe", address: "10.10.0.0/24" },
  ];
<<<<<<< HEAD
  const adds = subnets.flatMap(({ name, address }) => [
    `add chain=forward src-address=${address} out-interface=ether1 protocol=tcp dst-port=22,1194,1723 action=drop place-before=0 comment="netgrid-egress-tcp-${name} __TAG__"`,
    `add chain=forward src-address=${address} out-interface=ether1 protocol=udp dst-port=500,1194,1701,4500,51820 action=drop place-before=0 comment="netgrid-egress-udp-${name} __TAG__"`,
    `add chain=forward src-address=${address} out-interface=ether1 protocol=gre action=drop place-before=0 comment="netgrid-egress-gre-${name} __TAG__"`,
    `add chain=forward src-address=${address} out-interface=ether1 protocol=ipsec-esp action=drop place-before=0 comment="netgrid-egress-esp-${name} __TAG__"`,
  ]);
  // Rewritten only when the rule set itself changes, not on every sync.
  return buildManagedBlockLines({
    menu: "/ip firewall filter",
    prefix: "netgrid-egress-",
    adds,
    failure: "NetGrid: customer tunnel restriction failed",
  });
=======
  const rules = subnets.flatMap(({ name, address }) => [
    `:do { add chain=forward src-address=${address} out-interface=ether1 protocol=tcp dst-port=22,1194,1723 action=drop place-before=0 comment="netgrid-egress-tcp-${name}" } on-error={ :log warning "NetGrid: customer TCP tunnel restriction failed (${name})" }`,
    `:do { add chain=forward src-address=${address} out-interface=ether1 protocol=udp dst-port=500,1194,1701,4500,51820 action=drop place-before=0 comment="netgrid-egress-udp-${name}" } on-error={ :log warning "NetGrid: customer UDP tunnel restriction failed (${name})" }`,
    `:do { add chain=forward src-address=${address} out-interface=ether1 protocol=gre action=drop place-before=0 comment="netgrid-egress-gre-${name}" } on-error={ :log warning "NetGrid: customer GRE restriction failed (${name})" }`,
    `:do { add chain=forward src-address=${address} out-interface=ether1 protocol=ipsec-esp action=drop place-before=0 comment="netgrid-egress-esp-${name}" } on-error={ :log warning "NetGrid: customer IPsec restriction failed (${name})" }`,
  ]);
  return [
    "/ip firewall filter",
    ':do { remove [find where comment~"^netgrid-egress-"] } on-error={}',
    ...rules,
  ];
>>>>>>> 6aeffd16cee102d6a0e568c65a10f345a007c1ca
}

/** Devices the tenant blocked: no hotspot access, and any running session is dropped at once. */
export function buildBlockLines(macs: string[]): string[] {
  const list = [...new Set(macs.filter(isUsableMac))];
<<<<<<< HEAD
  return buildManagedBlockLines({
    menu: "/ip hotspot ip-binding",
    prefix: BLOCK_COMMENT,
    adds: list.map(
      (m) =>
        `add mac-address=${m} type=blocked server=netgrid-hs comment="${BLOCK_COMMENT} __TAG__"`,
    ),
    after: list.map((m) => `:do { /ip hotspot active remove [find where mac-address=${m}] } on-error={}`),
    failure: "NetGrid: blocked device list could not be applied",
  });
=======
  return [
    "/ip hotspot ip-binding",
    `:do { remove [find where comment="${BLOCK_COMMENT}"] } on-error={}`,
    ...list.flatMap((m) => [
      `:do { add mac-address=${m} type=blocked server=netgrid-hs comment="${BLOCK_COMMENT}" } on-error={}`,
      `:do { /ip hotspot active remove [find where mac-address=${m}] } on-error={}`,
    ]),
  ];
>>>>>>> 6aeffd16cee102d6a0e568c65a10f345a007c1ca
}

/**
 * Anti-tethering. Detection (address list of suspects) is always on; the TTL=1 rule that actually
<<<<<<< HEAD
 * stops sharing is added only when the router's block_tethering switch is on. The rules are rewritten
 * only when that setting (or the rules themselves) changes, so flipping the switch still takes effect
 * within one sync.
 */
export function buildTetherLines(blockTethering: boolean): string[] {
  const adds = [63, 127].map(
    (ttl) =>
      `add chain=prerouting in-interface=netgrid-lan ttl=equal:${ttl} action=add-src-to-address-list address-list=${TETHER_LIST} address-list-timeout=30m comment="netgrid-ttl-detect-${ttl} __TAG__"`,
  );
  if (blockTethering) {
    adds.push(
      'add chain=postrouting out-interface=netgrid-lan action=change-ttl new-ttl=set:1 comment="netgrid-ttl-enforce __TAG__"',
    );
  }
  const lines = buildManagedBlockLines({
    menu: "/ip firewall mangle",
    prefix: "netgrid-ttl",
    adds,
    failure: "NetGrid: anti-tethering rules could not be applied",
  });
  if (blockTethering) {
    lines.push(
      ':if ([:len [/ip firewall mangle find where comment~"^netgrid-ttl-enforce"]] = 0) do={ :log warning "NetGrid: sharing-protection rule is NOT installed" }',
=======
 * stops sharing is added only when the router's block_tethering switch is on. Rules are rebuilt
 * each sync, so flipping the switch takes effect within 2 minutes.
 */
export function buildTetherLines(blockTethering: boolean): string[] {
  const lines = [
    "/ip firewall mangle",
    ':do { remove [find where comment~"^netgrid-ttl"] } on-error={}',
  ];
  for (const ttl of [63, 127]) {
    lines.push(
      `:do { add chain=prerouting in-interface=netgrid-lan ttl=equal:${ttl} action=add-src-to-address-list address-list=${TETHER_LIST} address-list-timeout=30m comment="netgrid-ttl-detect-${ttl}" } on-error={}`,
    );
  }
  if (blockTethering) {
    lines.push(
      ':do { add chain=postrouting out-interface=netgrid-lan action=change-ttl new-ttl=set:1 comment="netgrid-ttl-enforce" } on-error={}',
      ':if ([:len [/ip firewall mangle find where comment="netgrid-ttl-enforce"]] = 0) do={ :log warning "NetGrid: sharing-protection rule is NOT installed" }',
>>>>>>> 6aeffd16cee102d6a0e568c65a10f345a007c1ca
      // FastTrack skips the mangle table, so fast-tracked connections would not be covered.
      ':if ([:len [/ip firewall filter find where action=fasttrack-connection and disabled=no]] > 0) do={ :log warning "NetGrid: FastTrack is on, sharing protection cannot act on fast-tracked traffic" }',
    );
  }
  return lines;
}

// RouterOS code of the report script (written with plain "$"; escaped when emitted, see below).
const DEVICE_SCRIPT = `
:local d ""
:local n 0
:foreach h in=[/ip hotspot host find] do={
  :if ($n < ${MAX_DEVICES_PER_REPORT}) do={
    :do {
      :local m [/ip hotspot host get $h mac-address]
      :local mac [:tostr $m]
      :local ip [:tostr [/ip hotspot host get $h address]]
      :local au [:tostr [/ip hotspot host get $h authorized]]
      :local usr ""
      :local hn ""
      :local bi "0"
      :local bo "0"
      :local up ""
      :local tt 0
      :local act [/ip hotspot active find where mac-address=$m]
      :if ([:len $act] > 0) do={
        :local active [:pick $act 0]
        :set usr [/ip hotspot active get $active user]
        :set bi [:tostr [/ip hotspot active get $active bytes-in]]
        :set bo [:tostr [/ip hotspot active get $active bytes-out]]
        :set up [:tostr [/ip hotspot active get $active uptime]]
      }
      :do {
        :local ls [/ip dhcp-server lease find where mac-address=$m]
        :if ([:len $ls] > 0) do={
          # The customer's device chooses its own name, and "|" / ";" separate our fields, so only
          # plain characters are kept (otherwise a crafted name could forge extra device records).
          :local raw [/ip dhcp-server lease get [:pick $ls 0] host-name]
          :local lim [:len $raw]
          :if ($lim > 40) do={ :set lim 40 }
          :if ($lim > 0) do={
            :local max ($lim - 1)
            :for i from=0 to=$max do={
              :local j ($i + 1)
              :local c [:pick $raw $i $j]
              :if ($c ~ "^[A-Za-z0-9._ -]$") do={ :set hn ($hn . $c) }
            }
          }
        }
      } on-error={}
      :if ([:len [/ip firewall address-list find where list=${TETHER_LIST} and address=$ip]] > 0) do={ :set tt 1 }
      :set d ($d . $mac . "|" . $ip . "|" . $hn . "|" . $usr . "|" . $au . "|" . $tt . "|" . $bi . "|" . $bo . "|" . $up . ";")
      :set n ($n + 1)
    } on-error={}
  }
}
:do { /tool fetch url="__URL__" http-method=post http-data=$d mode=https keep-result=no } on-error={ :log warning "NetGrid: device report failed" }
`;

const PUSH_URL = /^https:\/\/[A-Za-z0-9.-]+(:\d+)?\/api\/public\/router\/devices\/[A-Za-z0-9_-]+$/;

/**
 * Installs the report script and its 1-minute scheduler on the router. Because the sync script is
 * fetched every 5 minutes, routers that were provisioned before this feature existed pick it up
<<<<<<< HEAD
 * automatically. Nothing is written when the router already has the current script and schedule.
=======
 * automatically. The scheduler is only created when missing: re-creating it on every sync would
 * keep resetting its timer.
>>>>>>> 6aeffd16cee102d6a0e568c65a10f345a007c1ca
 */
export function buildDeviceAgentLines(pushUrl: string): string[] {
  if (!PUSH_URL.test(pushUrl)) return [];
  // Variables are written as plain "$name" inside the braced source, exactly like the WAN, interface and
  // heartbeat scripts that have always worked. (An escaped "\$" is only valid inside a quoted string.)
  // Comment lines are for readers of this file only: keep them out of the script the router imports.
  const code = DEVICE_SCRIPT.split("\n")
    .filter((l) => !l.trim().startsWith("#"))
    .join("\n");
  const source = code.replace("__URL__", pushUrl);
<<<<<<< HEAD
  // The script is rewritten on the router only when its text changed, and the scheduler only when its
  // interval or action differs (re-creating either every sync is a configuration write each time).
  return [
    ...buildScriptInstallLines("netgrid-devices", source),
    ...buildSchedulerLines("netgrid-devices", "1m", "netgrid-devices"),
=======
  return [
    "/system script",
    ":do { remove [find where name=netgrid-devices] } on-error={}",
    `:do { add name=netgrid-devices source={${source}} } on-error={}`,
    ':do { :if ([:len [/system scheduler find where name=netgrid-devices]] = 0) do={ /system scheduler add name=netgrid-devices interval=1m on-event="/system script run netgrid-devices" } else={ /system scheduler set [find where name=netgrid-devices] interval=1m } } on-error={}',
>>>>>>> 6aeffd16cee102d6a0e568c65a10f345a007c1ca
  ];
}
