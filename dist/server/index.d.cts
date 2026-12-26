/**
 * Framework-agnostic HTTP error hierarchy.
 * Works with Express, Hono, or any Node.js server framework.
 */
declare class AppError extends Error {
    readonly statusCode: number;
    readonly code: string;
    readonly details?: unknown;
    constructor(message: string, statusCode?: number, code?: string, details?: unknown, options?: ErrorOptions);
    /** Serialize to a JSON-friendly object for API responses. */
    toJSON(): {
        code: string;
        message: string;
        details?: unknown;
    };
}
declare class BadRequestError extends AppError {
    constructor(message?: string, details?: unknown, options?: ErrorOptions);
}
declare class UnauthorizedError extends AppError {
    constructor(message?: string, details?: unknown, options?: ErrorOptions);
}
declare class ForbiddenError extends AppError {
    constructor(message?: string, details?: unknown, options?: ErrorOptions);
}
declare class NotFoundError extends AppError {
    constructor(message?: string, details?: unknown, options?: ErrorOptions);
}
declare class ConflictError extends AppError {
    constructor(message?: string, details?: unknown, options?: ErrorOptions);
}
declare class UnprocessableEntityError extends AppError {
    constructor(message?: string, details?: unknown, options?: ErrorOptions);
}
declare class TooManyRequestsError extends AppError {
    constructor(message?: string, details?: unknown, options?: ErrorOptions);
}
declare class InternalServerError extends AppError {
    constructor(message?: string, details?: unknown, options?: ErrorOptions);
}

/**
 * Resolve JWT signing secret with fail-fast protection in production.
 * Rejects weak placeholder secrets in production and generates an ephemeral
 * random secret in non-production environments.
 */
declare function resolveJwtSecret(envSecret: string | undefined, nodeEnv?: string | undefined): string;
/**
 * Determine whether an IPv4 or IPv6 address belongs to a private, loopback,
 * link-local, CGNAT, NAT64/6to4-private, multicast, documentation, or unspecified range.
 */
declare function isPrivateOrReservedIp(rawIp: string): boolean;
interface SafeFetchOptions extends RequestInit {
    /** Allow localhost/private IPs (for local development/tests only) */
    allowLocal?: boolean;
    /** Maximum number of HTTP redirects to follow (default: 3) */
    maxRedirects?: number;
    /** Total timeout across all redirect hops in milliseconds (default: 10000) */
    timeoutMs?: number;
    /** Optional response size cap in bytes when using pinned Node HTTP transport */
    maxResponseBytes?: number;
}
/**
 * Validate a URL against SSRF by inspecting scheme, hostname, and DNS-resolved IP addresses.
 */
declare function assertSafeUrl(rawUrl: string, allowLocal?: boolean): Promise<URL>;
/**
 * SSRF-hardened fetch wrapper that validates DNS-resolved IPs, pins resolved IPs against
 * DNS rebinding in Node.js, strips sensitive credentials on cross-origin redirects, and
 * re-validates every redirect hop under a single total timeout deadline.
 */
declare function safeFetch(rawUrl: string, options?: SafeFetchOptions): Promise<Response>;

interface CorsCheckOptions {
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
declare function isCorsOriginAllowed(origin: string | undefined, requestHost: string | undefined, allowedOrigins: readonly string[], options?: CorsCheckOptions): boolean;
interface CorsRequestLike {
    header(name: string): string | undefined;
    protocol?: string;
}
interface CorsDelegateOptions {
    /** Trust X-Forwarded-Host / X-Forwarded-Proto headers (enable ONLY behind a trusted reverse proxy) */
    trustProxy?: boolean;
    /** Credentials header flag (default: true) */
    credentials?: boolean;
}
/**
 * Parse a comma-separated CORS_ORIGIN env value into normalized origin strings.
 */
declare function parseAllowedOrigins(raw?: string): string[];
/**
 * Framework-agnostic per-request CORS options delegate compatible with Express `cors(delegate)`.
 * Honors `X-Forwarded-Host` and `X-Forwarded-Proto` only when `trustProxy` is explicitly enabled.
 */
declare function createCorsDelegate(allowedOrigins: readonly string[], options?: CorsDelegateOptions): (req: CorsRequestLike, callback: (err: Error | null, corsOptions?: {
    origin: boolean;
    credentials: boolean;
}) => void) => void;

/**
 * Validate that a URL is an HTTPS Slack Incoming Webhook endpoint (`https://hooks.slack.com/services/...`).
 */
declare function isValidSlackWebhookUrl(rawUrl: string): boolean;
interface SendSlackWebhookOptions {
    /** Timeout in milliseconds (default: 10000) */
    timeoutMs?: number;
}
/**
 * Send a JSON payload to a validated Slack Incoming Webhook URL using SSRF-hardened `safeFetch`
 * with redirects disabled (`maxRedirects: 0`).
 */
declare function sendSlackWebhook(webhookUrl: string, payload: Record<string, unknown>, options?: SendSlackWebhookOptions): Promise<Response>;

interface HeaderReader {
    get(name: string): string | null | undefined;
}
/**
 * Extract client IP address safely.
 * Only trusts proxy headers (`CF-Connecting-IP`, `X-Real-IP`, `X-Forwarded-For`) when
 * `trustProxy` is explicitly enabled; otherwise falls back to the direct socket `remoteAddress`.
 */
declare function extractClientIp(headers: HeaderReader | Record<string, string | string[] | undefined>, remoteAddress?: string, trustProxy?: boolean): string;
interface MemoryRateLimiterOptions {
    /** Sliding/fixed window duration in milliseconds */
    windowMs: number;
    /** Maximum allowed hits per key within `windowMs` */
    max: number;
    /** Hard cap on tracked keys to protect against memory exhaustion (default: 10000) */
    maxEntries?: number;
}
interface RateLimitResult {
    allowed: boolean;
    remaining: number;
    resetAt: number;
    retryAfterSeconds: number;
}
interface MemoryRateLimiter {
    check(key: string, now?: number): RateLimitResult;
    reset(key?: string): void;
    dispose(): void;
    readonly size: number;
}
/**
 * Framework-agnostic in-memory fixed-window rate limiter with bounded key capacity
 * and unref'd background expiration cleanup.
 */
declare function createMemoryRateLimiter(options: MemoryRateLimiterOptions): MemoryRateLimiter;

export { AppError, BadRequestError, ConflictError, type CorsCheckOptions, type CorsDelegateOptions, type CorsRequestLike, ForbiddenError, type HeaderReader, InternalServerError, type MemoryRateLimiter, type MemoryRateLimiterOptions, NotFoundError, type RateLimitResult, type SafeFetchOptions, type SendSlackWebhookOptions, TooManyRequestsError, UnauthorizedError, UnprocessableEntityError, assertSafeUrl, createCorsDelegate, createMemoryRateLimiter, extractClientIp, isCorsOriginAllowed, isPrivateOrReservedIp, isValidSlackWebhookUrl, parseAllowedOrigins, resolveJwtSecret, safeFetch, sendSlackWebhook };
