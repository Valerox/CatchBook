/**
 * A small fixed-window rate limiter for the credential endpoints.
 *
 * State lives in this process's memory, which suits the target deployment: one
 * Node container on a Raspberry Pi. It is deliberately not a distributed limiter
 * — if Catchbook is ever run behind multiple replicas this needs to move to the
 * database or a shared cache, and the call sites are marked accordingly.
 */

interface Window {
  count: number;
  resetAt: number;
}

const windows = new Map<string, Window>();

/** Drop expired entries so a long-running process cannot leak memory. */
function sweep(now: number): void {
  if (windows.size < 512) return;
  for (const [key, window] of windows) {
    if (window.resetAt <= now) windows.delete(key);
  }
}

export interface RateLimitResult {
  ok: boolean;
  retryAfterSeconds: number;
}

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  sweep(now);

  const existing = windows.get(key);
  if (!existing || existing.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSeconds: 0 };
  }

  existing.count += 1;
  if (existing.count > limit) {
    return {
      ok: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  return { ok: true, retryAfterSeconds: 0 };
}

/**
 * Best-effort client identity. Behind a reverse proxy this is the
 * `X-Forwarded-For` head; direct connections fall back to a single bucket,
 * which still throttles a lone attacker.
 */
export function clientKey(request: Request, scope: string): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
  return `${scope}:${ip}`;
}

/** Clears all state. Test helper. */
export function resetRateLimits(): void {
  windows.clear();
}
