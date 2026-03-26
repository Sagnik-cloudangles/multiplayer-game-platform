export type RateLimitResult = { ok: true } | { ok: false };

export interface RateLimiter {
  consume(key: string, limit: number, windowMs: number): Promise<RateLimitResult>;
}

/**
 * In-memory fixed-window rate limiter.
 * - Accurate enough for MVP.
 * - Not shared across server instances.
 */
export function createMemoryFixedWindowRateLimiter(): RateLimiter {
  const windows = new Map<string, { windowStart: number; count: number }>();

  return {
    async consume(key, limit, windowMs) {
      const now = Date.now();
      const w = windows.get(key);
      if (!w || now - w.windowStart >= windowMs) {
        windows.set(key, { windowStart: now, count: 1 });
        return { ok: true };
      }
      if (w.count >= limit) return { ok: false };
      w.count++;
      return { ok: true };
    },
  };
}

