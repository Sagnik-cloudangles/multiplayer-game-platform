/**
 * In-memory fixed-window rate limiter.
 * - Accurate enough for MVP.
 * - Not shared across server instances.
 */
export function createMemoryFixedWindowRateLimiter() {
    const windows = new Map();
    return {
        async consume(key, limit, windowMs) {
            const now = Date.now();
            const w = windows.get(key);
            if (!w || now - w.windowStart >= windowMs) {
                windows.set(key, { windowStart: now, count: 1 });
                return { ok: true };
            }
            if (w.count >= limit)
                return { ok: false };
            w.count++;
            return { ok: true };
        },
    };
}
//# sourceMappingURL=rateLimit.js.map