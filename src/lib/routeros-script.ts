// Small building blocks for generated RouterOS code. Pure functions (no env / DB access).
//
// Why these exist (all three came out of "customers get signed out" and "router lost its
// configuration after a power cut"):
//
//  * Lists of names are sent to the router in chunks. RouterOS 6 limits a string variable to
//    4096 bytes, so one long list was silently cut short, and everything past the cut looked
//    "no longer valid" to the cleanup code, which then disconnected those customers.
//  * Scripts and settings are only written when they differ. Every `add`/`set`/`remove` is a write
//    to the router's flash; rewriting dozens of items every few seconds keeps the flash busy all
//    day, so a power cut is far more likely to land in the middle of a write.
//  * Values read from the router are coerced to strings before they are compared. In RouterOS an
//    unset property is nil, and `nil != ""` is TRUE, so a naive comparison "changed" on every run.

/** FNV-1a, 32 bit. Small, synchronous and identical in every JavaScript runtime. */
function fnv1a(input: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** 16 hex characters (two independent FNV-1a passes). Used to tell "same content" from "changed". */
export function shortHash(input: string): string {
  const a = fnv1a(input, 0x811c9dc5).toString(16).padStart(8, "0");
  const b = fnv1a(input, 0x9747b28c).toString(16).padStart(8, "0");
  return `${a}${b}`;
}

/** RouterOS 6 stores at most 4096 bytes in a string variable; stay well under it. */
export const MAX_SET_CHUNK_BYTES = 2800;

export interface NameSet {
  /** RouterOS lines that declare the chunk variables (`:local <name>`, `<name>2`, ...). */
  lines: string[];
  /**
   * RouterOS condition that is true when the value held in `keyVar` is in NONE of the chunks.
   * `keyVar` must hold the value wrapped in commas, e.g. `:local k (",". $code . ",")`.
   */
  missingFrom(keyVar: string): string;
  /** Number of chunk variables (always at least 1). */
  chunks: number;
}

/**
 * Declares a set of names as comma-delimited strings (",A,B,C,") split into chunks that fit RouterOS 6.
 * Membership is a substring search for ",<value>," so it is exact and never depends on how RouterOS
 * would type an element (a numeric looking voucher code stays a string). Items must not contain a
 * comma or a quote; every caller validates its items against a strict character set first.
 */
export function buildNameSet(varName: string, items: readonly string[]): NameSet {
  const chunks: string[] = [];
  let current = ",";
  for (const item of items) {
    if (!item || /[,"\\\s]/.test(item)) continue;
    if (current.length > 1 && current.length + item.length + 1 > MAX_SET_CHUNK_BYTES) {
      chunks.push(current);
      current = ",";
    }
    current += `${item},`;
  }
  chunks.push(current);

  const names = chunks.map((_, i) => (i === 0 ? varName : `${varName}${i + 1}`));
  return {
    lines: chunks.map((chunk, i) => `:local ${names[i]} "${chunk}"`),
    missingFrom: (keyVar) =>
      `(${names.map((n) => `([:typeof [:find $${n} $${keyVar}]] = "nil")`).join(" && ")})`,
    chunks: chunks.length,
  };
}

/**
 * Installs (or replaces) a RouterOS script ONLY when its content changed. The script is tagged with a
 * hash of its source in the comment, so an unchanged script is left alone instead of being removed and
 * added again on every sync (which rewrote the same flash blocks every five minutes).
 */
export function buildScriptInstallLines(name: string, source: string): string[] {
  const tag = `ng:${shortHash(source)}`;
  return [
    "/system script",
    `:do { :if ([:len [find where name=${name} comment="${tag}"]] = 0) do={ :do { remove [find where name=${name}] } on-error={}; add name=${name} comment="${tag}" source={${source}} } } on-error={ :log warning "NetGrid: could not install script ${name}" }`,
  ];
}

/**
 * Creates a scheduler entry when it is missing, and only touches an existing one when its interval or
 * action really differs (re-setting identical values still writes to flash and restarts its timer).
 */
export function buildSchedulerLines(name: string, interval: string, script: string): string[] {
  const event = `/system script run ${script}`;
  return [
    `:do { :local ngS [/system scheduler find where name=${name}]; :if ([:len $ngS] = 0) do={ /system scheduler add name=${name} interval=${interval} on-event="${event}" } else={ :local ngSame false; :do { :if ((("" . [/system scheduler get $ngS interval]) = [:tostr [:totime ${interval}]]) && (("" . [/system scheduler get $ngS on-event]) = "${event}")) do={ :set ngSame true } } on-error={}; :if (!$ngSame) do={ /system scheduler set $ngS interval=${interval} on-event="${event}" } } } on-error={ :log warning "NetGrid: scheduler ${name} could not be set" }`,
  ];
}

/**
 * RouterOS lines that make sure hotspot MAC login is on (used for MAC-pinned vouchers and smart TVs).
 * Settings are only written when they are not already in place: this runs on every 10 second voucher
 * refresh, and changing the hotspot profile of a live hotspot is not something to repeat needlessly.
 */
export function buildHotspotMacLoginLines(failureLog: string): string[] {
  return [
    `:do { :local ngHp [/ip hotspot profile find where name=netgrid-hsprof]; :local ngLb (",". ("" . [/ip hotspot profile get $ngHp login-by]) . ","); :local ngMode ("" . [/ip hotspot profile get $ngHp mac-auth-mode]); :if (([:typeof [:find $ngLb ",mac,"]] = "nil") || ($ngMode != "mac-as-username")) do={ /ip hotspot profile set $ngHp login-by=http-chap,http-pap,mac-cookie,mac mac-auth-mode=mac-as-username mac-auth-password="" } } on-error={ :log warning "${failureLog}" }`,
  ];
}

/**
 * One sync shortly after the router boots. After a power cut the router should come back fully working
 * on its own; this makes sure the sync does not have to wait for its normal 5 minute timer, and it
 * restores anything kept outside persistent storage (for example the hotspot login page).
 * A scheduler with start-time=startup and interval=0s runs exactly once per boot.
 */
export function buildBootSyncLines(): string[] {
  return [
    ':do { :if ([:len [/system scheduler find where name=netgrid-boot]] = 0) do={ /system scheduler add name=netgrid-boot start-time=startup interval=0s on-event=":delay 45s; /system script run netgrid-sync" } } on-error={ :log warning "NetGrid: boot sync scheduler could not be set" }',
  ];
}

/**
 * Routers with a "flash" folder keep files in RAM everywhere except inside flash/, so they lose them
 * at every reboot or power cut. The hotspot pages were kept in a plain "hotspot" folder, i.e. in RAM:
 * after a power cut the captive-portal redirect (login.html) was gone and customers saw MikroTik's own
 * login page instead of the portal. This moves an existing profile to flash/hotspot (copying the login
 * page first so there is no gap). It does nothing on routers without a flash folder.
 */
export function buildHotspotHtmlDirectoryMigrationLines(): string[] {
  return [
    ":do {",
    '  :if ([:len [/file find where name="flash"]] > 0) do={',
    "    :local ngHp [/ip hotspot profile find where name=netgrid-hsprof]",
    '    :if (([:len $ngHp] > 0) && (("" . [/ip hotspot profile get $ngHp html-directory]) = "hotspot")) do={',
    '      :do { :local ngBody [/file get [/file find where name="hotspot/login.html"] contents]; :if (([:len $ngBody] > 0) && ([:len [/file find where name="flash/hotspot/login.html"]] = 0)) do={ /file add name="flash/hotspot/login.html" contents=$ngBody } } on-error={}',
    '      :if ([:len [/file find where name="flash/hotspot/login.html"]] > 0) do={',
    "        /ip hotspot profile set $ngHp html-directory=flash/hotspot",
    '        :log info "NetGrid: hotspot pages moved to flash so they survive a power cut"',
    "      }",
    "    }",
    "  }",
    '} on-error={ :log warning "NetGrid: could not move hotspot pages to flash" }',
  ];
}

/**
 * A block of router rules (firewall filter / mangle, hotspot ip-binding, ...) that is applied ONLY when
 * its content changed.
 *
 * The sync used to remove all of these rules and add them again every 5 minutes, which is a constant
 * stream of configuration writes for rules that almost never change. Every rule added here carries the
 * fingerprint of the whole block in its comment (`<name> ng:<hash>`). The block is rebuilt when the
 * rules on the router are not exactly the expected, current set: wrong count, a rule from an older
 * version (no fingerprint, or a different one), or leftovers when the block should now be empty.
 *
 *  - `prefix`   comment prefix every rule of the block starts with, e.g. "netgrid-egress-"
 *  - `adds`     one `add ...` command per rule; each must contain __TAG__ where the fingerprint goes,
 *               e.g. `comment="netgrid-egress-tcp-hotspot __TAG__"`
 *  - `after`    commands that run only when the block was rebuilt (e.g. dropping a blocked device's session)
 *  - `failure`  log text if applying the block fails
 */
export function buildManagedBlockLines(opts: {
  menu: string;
  prefix: string;
  adds: readonly string[];
  after?: readonly string[];
  failure: string;
}): string[] {
  const after = opts.after ?? [];
  const tag = `ng:${shortHash([opts.prefix, ...opts.adds, ...after].join("\n"))}`;
  const withTag = (s: string) => s.replaceAll("__TAG__", tag);
  const count = opts.adds.length;
  return [
    opts.menu,
    `:do { :if (([:len [find where comment~"^${opts.prefix}" and comment~"${tag}"]] != ${count}) || ([:len [find where comment~"^${opts.prefix}"]] != ${count})) do={`,
    `  :do { remove [find where comment~"^${opts.prefix}"] } on-error={}`,
    ...opts.adds.map((a) => `  :do { ${withTag(a)} } on-error={ :log warning "${opts.failure}" }`),
    ...after.map((a) => `  ${withTag(a)}`),
    `} } on-error={ :log warning "${opts.failure}" }`,
  ];
}

/**
 * One hotspot user that logs in by MAC address (smart TVs, and devices pinned to a voucher).
 * Must run with `/ip hotspot user` as the current menu. Adds the user when missing; otherwise rewrites
 * it ONLY when its profile, hotspot server or MAC differs (a changed profile also drops the live
 * session so the device reconnects under the new speed). `comment` marks users this code owns, so a
 * same-named user created by hand is never touched ("conflicts" is logged instead).
 */
export function buildMacUserLines(opts: {
  mac: string;
  profile: string;
  comment: string;
  conflictLog: string;
  failureLog: string;
}): string {
  const { mac, profile, comment } = opts;
  return `:do { :local ngU [find where name="${mac}" comment="${comment}"]; :if ([:len $ngU] = 0) do={ :if ([:len [find where name="${mac}"]] = 0) do={ add name="${mac}" password="" server=netgrid-hs profile=${profile} mac-address=${mac} comment="${comment}" } else={ :log warning "${opts.conflictLog}" } } else={ :if (("" . [get $ngU profile]) != "${profile}") do={ :do { /ip hotspot active remove [find where user="${mac}"] } on-error={}; set $ngU profile=${profile} }; :if ((("" . [get $ngU server]) != "netgrid-hs") || (("" . [get $ngU mac-address]) != "${mac}")) do={ set $ngU server=netgrid-hs mac-address=${mac} } } } on-error={ :log warning "${opts.failureLog}" }`;
}
