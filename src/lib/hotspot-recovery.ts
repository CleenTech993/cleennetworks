import { expiryFrom } from "@/lib/duration";

export function packageDurationSeconds(value: number | null, unit: string | null): number | null {
  if (!value || !unit || !Number.isFinite(value) || value <= 0) return null;
  const seconds = Date.parse(expiryFrom(value, unit, 0)) / 1000;
  return Number.isSafeInteger(seconds) && seconds > 0 ? seconds : null;
}

export function recoveryAllowance(
  durationSeconds: number,
  connectedSeconds: number,
  maximumRestorableSeconds = Number.POSITIVE_INFINITY,
): { eligible: boolean; restoredSeconds: number } {
  const duration = Math.max(0, Math.floor(durationSeconds));
  const used = Math.max(0, Math.floor(connectedSeconds));
  const maximumRestorable = Math.max(0, Math.floor(maximumRestorableSeconds));
  const restoredSeconds = Math.min(maximumRestorable, Math.max(0, duration - used));
  return {
    eligible: duration > 0 && restoredSeconds * 2 >= duration,
    restoredSeconds,
  };
}

/** "45 min", "3 hr 20 min", "2 days 4 hr". */
export function formatDuration(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return minutes % 60 ? `${hours} hr ${minutes % 60} min` : `${hours} hr`;
  const days = Math.floor(hours / 24);
  const label = `${days} ${days === 1 ? "day" : "days"}`;
  return hours % 24 ? `${label} ${hours % 24} hr` : label;
}

/** The SMS an affected customer receives. Kept within one or two SMS segments. */
export function recoveryMessage(provider: string, secondsLeft: number): string {
  return `${provider}: sorry for the internet outage. We've given you back your time: ${formatDuration(secondsLeft)} left. Reconnect to the Wi-Fi; if asked, enter the M-Pesa code from your payment SMS.`;
}
