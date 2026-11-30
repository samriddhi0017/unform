/**
 * Best-effort in-process sliding-window rate limiter. On serverless this is
 * per-instance only; it is abuse friction, not a security boundary.
 */
const buckets = new Map<string, number[]>();
const MAX_KEYS = 20000;

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): { ok: boolean; retryAfterSec: number } {
  const arr = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) {
    buckets.set(key, arr);
    return { ok: false, retryAfterSec: Math.ceil((windowMs - (now - arr[0])) / 1000) };
  }
  arr.push(now);
  buckets.set(key, arr);
  if (buckets.size > MAX_KEYS) {
    const first = buckets.keys().next().value;
    if (first) buckets.delete(first);
  }
  return { ok: true, retryAfterSec: 0 };
}
