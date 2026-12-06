export type RateLimitResult = {
  ok: boolean;
  retryAfterMs: number;
};

export function createRateLimiter({ limit, windowMs }: { limit: number; windowMs: number }) {
  const store = new Map<string, { count: number; resetAt: number }>();

  return {
    check(key: string, now: number = Date.now()): RateLimitResult {
      // Prune expired entries
      for (const [k, v] of store) {
        if (v.resetAt <= now) {
          store.delete(k);
        }
      }

      const existing = store.get(key);
      if (!existing) {
        store.set(key, { count: 1, resetAt: now + windowMs });
        return { ok: true, retryAfterMs: 0 };
      }

      if (existing.count >= limit) {
        return { ok: false, retryAfterMs: existing.resetAt - now };
      }

      existing.count++;
      return { ok: true, retryAfterMs: 0 };
    },
  };
}

export const LOGIN_LIMIT = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const INGEST_LIMIT = 120;
export const INGEST_WINDOW_MS = 60 * 1000;

export const loginLimiter = createRateLimiter({ limit: LOGIN_LIMIT, windowMs: LOGIN_WINDOW_MS });
export const ingestLimiter = createRateLimiter({ limit: INGEST_LIMIT, windowMs: INGEST_WINDOW_MS });

export function getClientIp(headers: { get(name: string): string | null }): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return "local";
}
