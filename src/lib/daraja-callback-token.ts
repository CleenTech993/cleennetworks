export async function tenantC2bCallbackToken(
  tenantId: string,
  shortcode: string,
  consumerSecret: string,
): Promise<string> {
  const secret = consumerSecret.trim();
  if (!secret) throw new Error("Daraja consumer secret is not configured.");

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const message = new TextEncoder().encode(`cleen-c2b-callback-v1\n${tenantId}\n${shortcode}`);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, message));
  return Array.from(signature, (byte) => byte.toString(16).padStart(2, "0")).join("");
}