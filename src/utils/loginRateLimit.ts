export type RateLimitScope = 'admin_login' | 'portal_nis';

interface RateLimitState {
  attempts: number;
  lockedUntil: number | null;
}

const MAX_ATTEMPTS = 3;
const LOCK_DURATION_MS = 60_000;

function getStorageKey(scope: RateLimitScope): string {
  return `rapdig_rate_limit_${scope}`;
}

function readState(scope: RateLimitScope): RateLimitState {
  try {
    const raw = localStorage.getItem(getStorageKey(scope));
    if (!raw) return { attempts: 0, lockedUntil: null };
    const parsed = JSON.parse(raw) as Partial<RateLimitState>;
    const state: RateLimitState = {
      attempts: typeof parsed.attempts === 'number' ? parsed.attempts : 0,
      lockedUntil: typeof parsed.lockedUntil === 'number' ? parsed.lockedUntil : null,
    };
    if (state.lockedUntil && Date.now() >= state.lockedUntil) {
      const reset: RateLimitState = { attempts: 0, lockedUntil: null };
      localStorage.setItem(getStorageKey(scope), JSON.stringify(reset));
      return reset;
    }
    return state;
  } catch {
    return { attempts: 0, lockedUntil: null };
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
    writeState(scope, { attempts: 0, lockedUntil: null });
    return 0;
  }
  return Math.ceil(diff / 1000);
}

export function recordFailedAttempt(scope: RateLimitScope): {
  attempts: number;
  maxAttempts: number;
  lockedSeconds: number;
} {
  const st = readState(scope);
  if (st.lockedUntil && Date.now() < st.lockedUntil) {
    return {
      attempts: MAX_ATTEMPTS,
      maxAttempts: MAX_ATTEMPTS,
      lockedSeconds: Math.ceil((st.lockedUntil - Date.now()) / 1000),
    };
  }

  const nextAttempts = st.attempts + 1;
  if (nextAttempts >= MAX_ATTEMPTS) {
    const lockedUntil = Date.now() + LOCK_DURATION_MS;
    writeState(scope, { attempts: MAX_ATTEMPTS, lockedUntil });
    return {
      attempts: MAX_ATTEMPTS,
      maxAttempts: MAX_ATTEMPTS,
      lockedSeconds: Math.ceil(LOCK_DURATION_MS / 1000),
    };
  }

  writeState(scope, { attempts: nextAttempts, lockedUntil: null });
  return {
    attempts: nextAttempts,
    maxAttempts: MAX_ATTEMPTS,
    lockedSeconds: 0,
  };
}

export function clearFailedAttempts(scope: RateLimitScope): void {
  try {
    localStorage.removeItem(getStorageKey(scope));
  } catch {
    // Ignore
  }
}
