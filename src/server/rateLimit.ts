export interface HeaderReader {
  get(name: string): string | null | undefined;
}

/**
 * Extract client IP address safely.
 * Only trusts proxy headers (`CF-Connecting-IP`, `X-Real-IP`, `X-Forwarded-For`) when
 * `trustProxy` is explicitly enabled; otherwise falls back to the direct socket `remoteAddress`.
 */
export function extractClientIp(
  headers: HeaderReader | Record<string, string | string[] | undefined>,
  remoteAddress?: string,
  trustProxy = false,
): string {
  const readHeader = (name: string): string | undefined => {
    if (typeof (headers as HeaderReader).get === "function") {
      return (headers as HeaderReader).get(name) ?? undefined;
    }
    const record = headers as Record<string, string | string[] | undefined>;
    const lower = name.toLowerCase();
    for (const [key, val] of Object.entries(record)) {
      if (key.toLowerCase() === lower) {
        return Array.isArray(val) ? val[0] : val;
      }
    }
    return undefined;
  };

  if (trustProxy) {
    const cfIp = readHeader("cf-connecting-ip")?.trim();
    if (cfIp) return cfIp;

    const realIp = readHeader("x-real-ip")?.trim();
    if (realIp) return realIp;

    const forwarded = readHeader("x-forwarded-for");
    if (forwarded) {
      // Read the rightmost non-empty hop appended by our trusted reverse proxy (resistant to client spoofing)
      const hops = forwarded
        .split(",")
        .map((h) => h.trim())
        .filter(Boolean);
      const trustedHop = hops[hops.length - 1];
      if (trustedHop) return trustedHop;
    }
  }

  const trimmedRemote = remoteAddress?.trim();
  return trimmedRemote && trimmedRemote.length > 0 ? trimmedRemote : "unknown";
}

export interface MemoryRateLimiterOptions {
  /** Sliding/fixed window duration in milliseconds */
  windowMs: number;
  /** Maximum allowed hits per key within `windowMs` */
  max: number;
  /** Hard cap on tracked keys to protect against memory exhaustion (default: 10000) */
  maxEntries?: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

export interface MemoryRateLimiter {
  check(key: string, now?: number): RateLimitResult;
  reset(key?: string): void;
  dispose(): void;
  readonly size: number;
}

/**
 * Framework-agnostic in-memory fixed-window rate limiter with bounded key capacity
 * and unref'd background expiration cleanup.
 */
export function createMemoryRateLimiter(options: MemoryRateLimiterOptions): MemoryRateLimiter {
  const windowMs = Math.max(1000, options.windowMs);
  const max = Math.max(1, options.max);
  const maxEntries = Math.max(100, options.maxEntries ?? 10_000);
  const entries = new Map<string, { count: number; resetAt: number }>();

  const prune = (now: number) => {
    for (const [k, entry] of entries) {
      if (now >= entry.resetAt) {
        entries.delete(k);
      }
    }
  };

  const cleanupTimer = setInterval(
    () => {
      prune(Date.now());
    },
    Math.min(windowMs, 60_000),
  );
  cleanupTimer.unref?.();

  return {
    check(key: string, now = Date.now()): RateLimitResult {
      let entry = entries.get(key);
      if (!entry || now >= entry.resetAt) {
        if (entries.size >= maxEntries) {
          prune(now);
          // Evict oldest entry if still at capacity
          if (entries.size >= maxEntries) {
            const oldestKey = entries.keys().next().value;
            if (oldestKey !== undefined) {
              entries.delete(oldestKey);
            }
          }
        }
        entry = { count: 0, resetAt: now + windowMs };
        entries.set(key, entry);
      }

      entry.count++;
      const allowed = entry.count <= max;
      const remaining = Math.max(0, max - entry.count);
      const retryAfterSeconds = allowed ? 0 : Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      return { allowed, remaining, resetAt: entry.resetAt, retryAfterSeconds };
    },
    reset(key?: string) {
      if (key === undefined) {
        entries.clear();
      } else {
        entries.delete(key);
      }
    },
    dispose() {
      clearInterval(cleanupTimer);
      entries.clear();
    },
    get size() {
      return entries.size;
    },
  };
}
