export interface CorsCheckOptions {
  /** Expected request protocol ("http:" or "https:"). When set, same-origin match enforces scheme equality. */
  requestProtocol?: string;
}

/**
 * Determine whether an incoming CORS Origin header is permitted.
 * Permits:
 * 1. Requests without an Origin header (same-origin navigations, curl, server-to-server)
 * 2. Exact matches against `allowedOrigins`
 * 3. Same-origin requests matching `requestHost` (and `requestProtocol` when provided)
 */
export function isCorsOriginAllowed(
  origin: string | undefined,
  requestHost: string | undefined,
  allowedOrigins: readonly string[],
  options: CorsCheckOptions = {},
): boolean {
  if (!origin) return true;
  if (allowedOrigins.includes(origin)) return true;
  if (!requestHost) return false;

  try {
    const parsedOrigin = new URL(origin);
    if (parsedOrigin.protocol !== "http:" && parsedOrigin.protocol !== "https:") {
      return false;
    }
    // Enforce scheme equality when requestProtocol is known to block http->https downgrade CORS
    if (options.requestProtocol) {
      const normalizedProto = options.requestProtocol.endsWith(":")
        ? options.requestProtocol.toLowerCase()
        : `${options.requestProtocol.toLowerCase()}:`;
      if (parsedOrigin.protocol !== normalizedProto) {
        return false;
      }
    }
    return parsedOrigin.host.toLowerCase() === requestHost.trim().toLowerCase();
  } catch {
    return false;
  }
}

export interface CorsRequestLike {
  header(name: string): string | undefined;
  protocol?: string;
}

export interface CorsDelegateOptions {
  /** Trust X-Forwarded-Host / X-Forwarded-Proto headers (enable ONLY behind a trusted reverse proxy) */
  trustProxy?: boolean;
  /** Credentials header flag (default: true) */
  credentials?: boolean;
}

/**
 * Parse a comma-separated CORS_ORIGIN env value into normalized origin strings.
 */
export function parseAllowedOrigins(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((item) => item.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

/**
 * Framework-agnostic per-request CORS options delegate compatible with Express `cors(delegate)`.
 * Honors `X-Forwarded-Host` and `X-Forwarded-Proto` only when `trustProxy` is explicitly enabled.
 */
export function createCorsDelegate(
  allowedOrigins: readonly string[],
  options: CorsDelegateOptions = {},
) {
  const { trustProxy = false, credentials = true } = options;

  return (
    req: CorsRequestLike,
    callback: (err: Error | null, corsOptions?: { origin: boolean; credentials: boolean }) => void,
  ): void => {
    const origin = req.header("Origin");
    const forwardedHost = trustProxy
      ? req.header("X-Forwarded-Host")?.split(",")[0]?.trim()
      : undefined;
    const requestHost =
      forwardedHost && forwardedHost.length > 0 ? forwardedHost : req.header("Host");

    const forwardedProto = trustProxy
      ? req.header("X-Forwarded-Proto")?.split(",")[0]?.trim()
      : undefined;
    const requestProtocol =
      forwardedProto && forwardedProto.length > 0 ? forwardedProto : req.protocol;

    if (isCorsOriginAllowed(origin, requestHost, allowedOrigins, { requestProtocol })) {
      callback(null, { origin: true, credentials });
      return;
    }

    callback(null, { origin: false, credentials });
  };
}
