/** Major RouterOS version the tenant picked for a router. */
export type RosVersion = 6 | 7;

export const rosVersionFrom = (value: string | null | undefined): RosVersion =>
  value?.trim().startsWith("7") ? 7 : 6;

export function mikrotikProvisionCommand(base: string, token: string, ros: RosVersion = 6): string {
  // "\\?" stops the RouterOS terminal treating the question mark as a request for help.
  const query = ros === 7 ? "\\?ros=7" : "";
  return `/tool fetch url="${base}/api/public/provision/${token}/router.rsc${query}" mode=https dst-path=auto-config.rsc; :delay 1s; /import file-name=auto-config.rsc`;
}
