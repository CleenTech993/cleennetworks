/** Time a new prompt is held back, so a double tap does not send two. */
export const STK_RETRY_WAIT_MS = 30_000;

// Daraja result codes that are final: the customer can never complete that prompt.
// Anything else (for example 1037, "customer could not be reached") may be a network delay, so the
// payment is given more time before it is treated as failed.
const FINAL_FAILURES: Record<string, string> = {
  "1": "Your M-Pesa balance was not enough to complete this payment.",
  "1032": "You cancelled the M-Pesa request.",
  "2001": "The M-Pesa PIN was not accepted.",
};

export function isFinalStkFailure(resultCode: string): boolean {
  return Object.hasOwn(FINAL_FAILURES, resultCode);
}

/** Customer-facing reason taken from a stored callback or status-query record. */
export function stkFailureReason(raw: unknown): string | null {
  const record = raw as {
    resultCode?: string | number;
    Body?: { stkCallback?: { ResultCode?: string | number } };
  } | null;
  const code = record?.Body?.stkCallback?.ResultCode ?? record?.resultCode;
  if (code === undefined || code === null) return null;
  if (String(code) === "1037") return "M-Pesa could not reach your phone. Check your network.";
  return FINAL_FAILURES[String(code)] ?? null;
}
