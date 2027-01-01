// WiFiDog is the external-portal protocol Ruijie/Reyee supports. The device calls us, so nothing on
// the customer's network has to be reachable from the internet.

/** The device's own sign-in address. Only private IPv4 is accepted, so this cannot redirect away. */
export function wifidogAuthUrl(address: string | null, port: string | null, mac: string) {
  if (!address || !/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)[\d.]+$/.test(address))
    return null;
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(address) || !/^\d{2,5}$/.test(port ?? "")) return null;
  return `http://${address}:${port}/wifidog/auth?token=${mac.replace(/:/g, "")}`;
}
