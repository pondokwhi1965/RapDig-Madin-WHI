export type RateLimitScope = 'admin_login' | 'portal_nis';

interface RateLimitState {
  attempts: number;
  lockedUntil: number | null;
  lockedAt?: number | null;
}

export interface RateLimitOptions {
  maxAttempts?: number;
  lockSeconds?: number;
}

const DEFAULT_MAX_ATTEMPTS = 3;
const DEFAULT_LOCK_SECONDS = 60;

function resolveLimits(options?: RateLimitOptions): { maxAttempts: number; lockDurationMs: number } {
  const maxAttempts =
    typeof options?.maxAttempts === 'number' && Number.isFinite(options.maxAttempts) && options.maxAttempts >= 1
      ? Math.min(20, Math.floor(options.maxAttempts))
      : DEFAULT_MAX_ATTEMPTS;
  const lockSeconds =
    typeof options?.lockSeconds === 'number' && Number.isFinite(options.lockSeconds) && options.lockSeconds >= 5
      ? Math.min(86400, Math.floor(options.lockSeconds))
      : DEFAULT_LOCK_SECONDS;
  return { maxAttempts, lockDurationMs: lockSeconds * 1000 };
}

function getStorageKey(scope: RateLimitScope): string {
  return `rapdig_rate_limit_${scope}`;
}

function readState(scope: RateLimitScope): RateLimitState {
  try {
    const raw = localStorage.getItem(getStorageKey(scope));
    if (!raw) return { attempts: 0, lockedUntil: null, lockedAt: null };
    const parsed = JSON.parse(raw) as Partial<RateLimitState>;
    const state: RateLimitState = {
      attempts: typeof parsed.attempts === 'number' ? parsed.attempts : 0,
      lockedUntil: typeof parsed.lockedUntil === 'number' ? parsed.lockedUntil : null,
      lockedAt: typeof parsed.lockedAt === 'number' ? parsed.lockedAt : null,
    };
    if (state.lockedUntil && Date.now() >= state.lockedUntil) {
      const reset: RateLimitState = { attempts: 0, lockedUntil: null, lockedAt: null };
      localStorage.setItem(getStorageKey(scope), JSON.stringify(reset));
      return reset;
    }
    return state;
  } catch {
    return { attempts: 0, lockedUntil: null, lockedAt: null };
  }
}

function writeState(scope: RateLimitScope, state: RateLimitState): void {
  try {
    localStorage.setItem(getStorageKey(scope), JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function getLockRemainingSeconds(scope: RateLimitScope): number {
  const st = readState(scope);
  if (!st.lockedUntil) return 0;
  const diff = st.lockedUntil - Date.now();
  if (diff <= 0) {
    writeState(scope, { attempts: 0, lockedUntil: null, lockedAt: null });
    return 0;
  }
  return Math.ceil(diff / 1000);
}

export function getLockStartedAt(scope: RateLimitScope): number | null {
  return readState(scope).lockedAt ?? null;
}

export function recordFailedAttempt(
  scope: RateLimitScope,
  options?: RateLimitOptions
): {
  attempts: number;
  maxAttempts: number;
  lockedSeconds: number;
  lockedAt: number | null;
} {
  const { maxAttempts, lockDurationMs } = resolveLimits(options);
  const st = readState(scope);
  if (st.lockedUntil && Date.now() < st.lockedUntil) {
    return {
      attempts: maxAttempts,
      maxAttempts,
      lockedSeconds: Math.ceil((st.lockedUntil - Date.now()) / 1000),
      lockedAt: st.lockedAt ?? null,
    };
  }

  const nextAttempts = st.attempts + 1;
  if (nextAttempts >= maxAttempts) {
    const now = Date.now();
    const lockedUntil = now + lockDurationMs;
    writeState(scope, { attempts: maxAttempts, lockedUntil, lockedAt: now });
    return {
      attempts: maxAttempts,
      maxAttempts,
      lockedSeconds: Math.ceil(lockDurationMs / 1000),
      lockedAt: now,
    };
  }

  writeState(scope, { attempts: nextAttempts, lockedUntil: null, lockedAt: null });
  return {
    attempts: nextAttempts,
    maxAttempts,
    lockedSeconds: 0,
    lockedAt: null,
  };
}

export function clearFailedAttempts(scope: RateLimitScope): void {
  try {
    localStorage.removeItem(getStorageKey(scope));
  } catch {
    // Ignore
  }
}
