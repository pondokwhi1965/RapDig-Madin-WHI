export const DB_QUOTA_EVENT = 'rapdig:db-quota-warning';
const DB_QUOTA_SESSION_KEY = 'rapdig_db_quota_warning_v1';

/**
 * Checks whether an error from Firebase Firestore indicates quota / capacity exhaustion.
 */
export function isFirestoreQuotaError(err: unknown): boolean {
  if (!err) return false;
  const code =
    typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code ?? '') : '';
  const msg =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && 'message' in err
        ? String((err as { message?: unknown }).message ?? '')
        : String(err);

  return (
    code.toLowerCase().includes('resource-exhausted') ||
    /resource-exhausted|quota|exceeded|storage limit|maximum.*size|too large/i.test(msg)
  );
}

export function getStoredDbQuotaWarning(): string | null {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    return window.sessionStorage.getItem(DB_QUOTA_SESSION_KEY);
  } catch {
    return null;
  }
}

export function reportDbQuotaWarning(reason: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage?.setItem(DB_QUOTA_SESSION_KEY, reason);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(DB_QUOTA_EVENT, { detail: { reason } }));
}

export function clearDbQuotaWarning(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage?.removeItem(DB_QUOTA_SESSION_KEY);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(DB_QUOTA_EVENT, { detail: { reason: null } }));
}

export async function withQuotaGuard<T>(op: () => Promise<T>): Promise<T> {
  try {
    return await op();
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      reportDbQuotaWarning(
        err instanceof Error
          ? err.message
          : 'Kuota atau kapasitas Firebase Firestore penuh (resource-exhausted).'
      );
    }
    throw err;
  }
}
