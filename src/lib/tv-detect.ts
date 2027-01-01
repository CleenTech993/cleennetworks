// TVs announce a hostname to the router. Matching on it keeps other customers' phones and laptops
// out of the public list.
const TV_NAME =
  /(^|[^a-z])tv([^a-z]|$)|smart-?tv|android-?tv|google-?tv|webos|bravia|roku|hisense|vidaa|vitron|skyworth|fire-?tv|chromecast|mi-?box/i;

export function isLikelyTv(hostname: string | null | undefined): boolean {
  return !!hostname && TV_NAME.test(hostname);
}
