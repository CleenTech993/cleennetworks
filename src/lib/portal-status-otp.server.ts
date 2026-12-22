export function generatePortalStatusCode(): string {
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  const value = buffer[0];
  if (value === undefined) throw new Error("Could not generate a verification code.");
  return String(value % 1_000_000).padStart(6, "0");
}

export async function hashPortalStatusCode(
  smsApiKey: string,
  tenantId: string,
  phone: string,
  code: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(smsApiKey),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const message = new TextEncoder().encode(`cleen-portal-status-v1\n${tenantId}\n${phone}\n${code}`);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, message));
  return Array.from(signature, (byte) => byte.toString(16).padStart(2, "0")).join("");
}