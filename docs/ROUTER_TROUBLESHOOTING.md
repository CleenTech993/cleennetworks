# Router troubleshooting (MikroTik)

Run these in a MikroTik terminal (WinBox → New Terminal, or SSH). Nothing here changes the router
unless it says so.

## 0. Run provisioning (RouterOS 6.49.x or 7.x)

Paste the setup command from the dashboard into the router terminal, not into a browser address bar.
Opening the `.rsc` URL in a browser only downloads the file; it does not configure the router. The
terminal command downloads `auto-config.rsc` and then imports that file. Wait for
`NetGrid: auto-config complete` in the terminal or router log.

RouterOS 6 does not support the ping `as-value` option used by newer versions. NetGrid's scripts use
the cross-version ping reply count; WAN latency/jitter and per-device latency are therefore not
reported by these scripts.

If the file downloaded but setup did not start, run this in the router terminal:

```
/import file-name=auto-config.rsc
```

Then continue with the checks below.

## 1. Is the router configured at all?

```
/interface bridge port print where bridge=netgrid-lan
/ip address print where comment=netgrid
/ip hotspot print
/interface pppoe-server server print
/ip dhcp-server print
/ip firewall nat print where comment~"netgrid"
```

- **No ports in `netgrid-lan`**: the setup script stopped before its last step. Customers cannot reach the
  hotspot or the PPPoE server. Re-run the setup command from the dashboard (Routers → the router → setup).
- Nothing at all: the setup command was never run on this router.

## 2. Is the router talking to the platform?

```
/system scheduler print where name~"netgrid"
/log print where message~"NetGrid"
/system script run netgrid-sync
/log print where message~"NetGrid"
```

You should see `NetGrid: users synced`. A line starting `NetGrid: ... sync skipped (database problem)`
means the platform could not read that part of its database; the router keeps what it already has.
Send that line to whoever runs the platform.

If the log shows `failure: ... 404` after `fetch`, the router's token is no longer valid. In the dashboard
open the router and generate a new setup command, then run it.

## 3. Hotspot

```
/ip hotspot user print count-only where comment="netgrid-voucher"
/ip hotspot user print where name="THECODE"
/ip hotspot active print
/ip hotspot host print
/ip dhcp-server lease print where mac-address=AA:BB:CC:DD:EE:FF
/ip hotspot profile print where name=netgrid-hsprof
/file print where name~"hotspot/login.html"
/ip dns static print where name~"hotspot"
```

- A phone stuck on **Obtaining IP address** has not reached the hotspot login yet. Check the DHCP
  server, pool, lease, and that the AP's router port is active in `netgrid-lan`:

```
/ip dhcp-server print detail where name=netgrid-dhcp
/ip pool print detail where name=netgrid-hs-pool
/ip dhcp-server lease print detail where mac-address=AA:BB:CC:DD:EE:FF
/interface bridge port print detail where bridge=netgrid-lan
/ip address print where interface=netgrid-lan
/log print where topics~"dhcp"
```

- In Hotspot → Cookies, `expires-in` is the RouterOS MAC-cookie lifetime, not the voucher's remaining
  package time. Package expiry is enforced from the platform's voucher expiry and removes the active
  login, managed user, and its cookie on the next voucher sync. Use `/ip hotspot active print detail`
  to confirm whether the client is currently authenticated.
- The voucher is missing from `hotspot user print`: it has not reached the router yet (the router learns
  about new vouchers every ~2 minutes). Run `/system script run netgrid-sync` and check again.
- The user's `mac-address` is not the customer's phone: the voucher is pinned to another device.
- `login.html` missing: the sync restores it on its next run (look for `hotspot login page restored`).

Watch a login attempt live:

```
/system logging add topics=hotspot,info,debug action=memory
/log print follow where topics~"hotspot"
```

(Remove it afterwards: `/system logging remove [find topics~"hotspot"]`.)

## 4. PPPoE

```
/ppp secret print count-only where comment="netgrid"
/ppp secret print where name="THEUSER"
/ppp active print
/interface pppoe-server server print
/log print where topics~"pppoe"
```

- The client is not in `ppp secret`: check it in the dashboard (active, not expired, assigned to this router
  or to "All routers") and run `/system script run netgrid-sync`.
- `ppp active` is empty but secrets exist: the customer's router/device is not reaching the server; check the
  bridge ports (section 1) and that the customer is on a port in `netgrid-lan`.

## 5. Internet from the router itself

```
/ping 8.8.8.8 count=3
/ping google.com count=3
/ip dhcp-client print
/ip route print where dst-address=0.0.0.0/0
```

If the first works and the second does not, DNS is the problem (`/ip dns print`).

## 6. Scripts written by the platform

```
/system script print where name~"netgrid"
/system script run netgrid-devices
/log print where topics~"script" and message~"error"
```

A script that was stored with `\$` in its body (older platform versions) fails with a syntax error here.
The next sync replaces it with a correct one.
<<<<<<< HEAD

## 7. Power cuts and customers being signed out

What changed and why:

- Re-running the provisioning command is now safe on a live router. It only creates what is missing and no longer removes the hotspot, PPPoE or DHCP servers, so active customers stay online.
- The platform scripts only write to the router when something actually differs. Constant configuration writes are what a power cut corrupts.
- On routers with a `flash/` folder the hotspot login files live in `flash/hotspot`. Files outside `flash/` are in RAM and vanish on reboot.
- A `netgrid-boot` scheduler (`start-time=startup`) runs a sync 45 seconds after boot.
- PPPoE and hotspot users are compared exactly (an empty value is not "different"), so active sessions are no longer kicked on every sync.

If the configuration is already gone after a power cut, run the provisioning command again. A router that kept its config picks up the fixes by itself within 5 minutes through its normal sync (scripts are rewritten once, to the new `ng:` tagged versions).

Checklist if it still happens:

1. Put the router on a UPS or a good-quality power supply. Repeated hard power loss can corrupt RouterOS storage no matter what the scripts do.
2. `/system resource print` and `/file print where name="flash"` to confirm whether a flash folder exists.
3. `/system scheduler print` should list netgrid-sync, netgrid-boot, netgrid-heartbeat and netgrid-voucher-sync.
4. `/log print where message~"NetGrid"` shows what failed.
5. `/system backup save name=netgrid-good` and `/export file=netgrid-good` once the router is working, so there is a fallback.
=======
>>>>>>> 6aeffd16cee102d6a0e568c65a10f345a007c1ca
