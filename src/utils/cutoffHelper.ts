import type { AppSettings } from '../types';

/**
 * Returns true if grade input/editing is locked via manual CutOff toggle or expired deadline.
 */
export function isCutOffLocked(
  appSettings: AppSettings | null | undefined,
  nowMs = Date.now()
): boolean {
  if (!appSettings) return false;
  if (appSettings.cutoff_locked) return true;
  if (appSettings.cutoff_deadline_at) {
    const deadlineMs = Date.parse(appSettings.cutoff_deadline_at);
    if (Number.isFinite(deadlineMs) && deadlineMs <= nowMs) {
      return true;
    }
  }
  return false;
}

/**
 * Returns remaining milliseconds before scheduled CutOff deadline, or null if none / already locked.
 */
export function getCutOffRemainingMs(
  appSettings: AppSettings | null | undefined,
  nowMs = Date.now()
): number | null {
  if (!appSettings || appSettings.cutoff_locked || !appSettings.cutoff_deadline_at) {
    return null;
  }
  const deadlineMs = Date.parse(appSettings.cutoff_deadline_at);
  if (!Number.isFinite(deadlineMs) || deadlineMs <= nowMs) {
    return null;
  }
  return deadlineMs - nowMs;
}

/**
 * Formats remaining milliseconds into a human-readable countdown string.
 */
export function formatCutOffCountdown(remainingMs: number): string {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  const timePart = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  return days > 0 ? `${days} hari ${timePart}` : timePart;
}

/**
 * Converts an ISO datetime string to local `YYYY-MM-DDTHH:mm` for datetime-local inputs.
 */
export function toDateTimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}
