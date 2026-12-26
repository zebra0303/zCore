import { ApiError } from "../../shared/errors/ApiError.js";
import { extractResponseError } from "../../shared/errors/handleApiError.js";
import { isAbortError } from "../../shared/errors/maskError.js";

export interface ApiClientOptions {
  /** Base URL prefix for all requests (default: "/api") */
  baseUrl?: string;
  /** Return extra headers (e.g. Authorization) to include in every request */
  getAuthHeaders?: () => Record<string, string>;
  /** Called when a 401 response is received (e.g. redirect to login) */
  onUnauthorized?: (path: string) => void;
  /** Credentials mode for fetch (default: "include") */
  credentials?: RequestCredentials;
  /** Number of retry attempts for idempotent 5xx/429/network errors (default: 0) */
  retries?: number;
  /** Base delay in milliseconds between retries using exponential backoff (default: 1000) */
  retryDelay?: number;
  /** Maximum delay cap in milliseconds including Retry-After headers (default: 30000) */
  maxRetryDelay?: number;
}

export interface ApiRequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
  /** Per-request timeout in milliseconds */
  timeout?: number;
  /** Override retry count (defaults to client retries for idempotent methods, 0 otherwise) */
  retries?: number;
}

const IDEMPOTENT_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Join baseUrl and path without producing double slashes or corrupting absolute/query URLs. */
function joinUrl(baseUrl: string, path: string): string {
  if (!path) return baseUrl;
  if (/^https?:\/\//i.test(path)) return path;
  const cleanBase = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  if (path.startsWith("?")) return `${cleanBase}${path}`;
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${cleanBase}${cleanPath}`;
}

/** Sleep that aborts immediately when the provided AbortSignal fires. */
function abortableSleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(
        signal.reason instanceof Error ? signal.reason : new DOMException("Aborted", "AbortError"),
      );
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(
        signal?.reason instanceof Error ? signal.reason : new DOMException("Aborted", "AbortError"),
      );
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Parse Retry-After header (delta-seconds or HTTP-date) into bounded milliseconds. */
function parseRetryAfterMs(header: string | null, maxDelayMs: number): number | null {
  if (!header) return null;
  const trimmed = header.trim();
  if (!trimmed) return null;
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, maxDelayMs);
  }
  const dateMs = Date.parse(trimmed);
  if (!Number.isNaN(dateMs)) {
    return Math.min(Math.max(0, dateMs - Date.now()), maxDelayMs);
  }
  return null;
}

/** Set a header entry case-insensitively in a map keyed by lowercase header name. */
function setHeaderEntry(target: Map<string, [string, string]>, name: string, value: string): void {
  target.set(name.toLowerCase(), [name, value]);
}

/**
 * Configurable fetch-based HTTP client.
 * Each project creates its own instance with project-specific auth strategy.
 */
export class ApiClient {
  private baseUrl: string;
  private getAuthHeaders: () => Record<string, string>;
  private onUnauthorized: (path: string) => void;
  private credentials: RequestCredentials;
  private retries: number;
  private retryDelay: number;
  private maxRetryDelay: number;

  constructor(options: ApiClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "/api";
    this.getAuthHeaders = options.getAuthHeaders ?? (() => ({}));
    this.onUnauthorized =
      options.onUnauthorized ??
      (() => {
        /* no-op */
      });
    this.credentials = options.credentials ?? "include";
    this.retries = Math.max(0, options.retries ?? 0);
    this.retryDelay = Math.max(0, options.retryDelay ?? 1000);
    this.maxRetryDelay = Math.max(1000, options.maxRetryDelay ?? 30_000);
  }

  /** Build request headers case-insensitively without mutating caller objects. */
  private buildHeaders(
    contentType?: string,
    extraHeaders?: Record<string, string>,
    omitContentType = false,
  ): Record<string, string> {
    const entries = new Map<string, [string, string]>();
    for (const [k, v] of Object.entries(this.getAuthHeaders())) {
      setHeaderEntry(entries, k, v);
    }
    if (contentType) {
      setHeaderEntry(entries, "Content-Type", contentType);
    }
    if (extraHeaders) {
      for (const [k, v] of Object.entries(extraHeaders)) {
        setHeaderEntry(entries, k, v);
      }
    }
    // Never send a caller Content-Type on FormData uploads so the browser sets the boundary
    if (omitContentType) {
      entries.delete("content-type");
    }
    // Case-insensitive Accept default to encourage JSON error payloads
    if (!entries.has("accept")) {
      setHeaderEntry(entries, "Accept", "application/json");
    }
    const headers: Record<string, string> = {};
    for (const [originalName, value] of entries.values()) {
      headers[originalName] = value;
    }
    return headers;
  }

  /** Safely parse JSON response while tolerating 204/205, empty bodies, and lightweight test mocks. */
  private async parseResponse<T>(res: Response): Promise<T> {
    const contentLength =
      typeof res.headers?.get === "function" ? res.headers.get("content-length") : null;
    if (res.status === 204 || res.status === 205 || contentLength === "0") {
      return undefined as T;
    }
    if (typeof res.text === "function") {
      const text = await res.text();
      if (!text.trim()) {
        return undefined as T;
      }
      try {
        return JSON.parse(text) as T;
      } catch (err) {
        // Wrap non-JSON 200 responses (e.g. HTML proxy/SPA fallback) as typed ApiError
        throw new ApiError("Invalid JSON response from server", res.status, undefined, {
          cause: err,
        });
      }
    }
    return res.json() as Promise<T>;
  }

  /** Handle non-ok response: fire unauthorized callback if 401, then throw ApiError with details. */
  private async handleError(res: Response, path: string): Promise<never> {
    if (res.status === 401) {
      try {
        this.onUnauthorized(path);
      } catch {
        // Ensure callback failures never suppress the thrown ApiError
      }
    }
    const fallback = `HTTP ${res.status}${res.statusText ? ` ${res.statusText}` : ""}`;
    const { message, details } = await extractResponseError(res, fallback);
    throw new ApiError(message, res.status, details);
  }

  /** Compose an AbortSignal from optional caller signal and timeout (with Safari <17.4 fallback). */
  private createSignal(options?: ApiRequestOptions): {
    signal?: AbortSignal;
    cleanup: () => void;
  } {
    const callerSignal = options?.signal;
    const timeout = options?.timeout !== undefined && options.timeout > 0 ? options.timeout : null;

    if (!callerSignal && timeout === null) {
      return { signal: undefined, cleanup: () => undefined };
    }
    if (callerSignal && timeout === null) {
      return { signal: callerSignal, cleanup: () => undefined };
    }
    if (!callerSignal && timeout !== null && typeof AbortSignal.timeout === "function") {
      return { signal: AbortSignal.timeout(timeout), cleanup: () => undefined };
    }
    if (
      callerSignal &&
      timeout !== null &&
      typeof AbortSignal.any === "function" &&
      typeof AbortSignal.timeout === "function"
    ) {
      return {
        signal: AbortSignal.any([callerSignal, AbortSignal.timeout(timeout)]),
        cleanup: () => undefined,
      };
    }

    // Fallback composite controller when AbortSignal.any / AbortSignal.timeout is unavailable
    const controller = new AbortController();
    const timer =
      timeout !== null
        ? setTimeout(() => {
            controller.abort(new DOMException("Request timed out", "TimeoutError"));
          }, timeout)
        : null;
    const onCallerAbort = () => {
      controller.abort(callerSignal?.reason ?? new DOMException("Aborted", "AbortError"));
    };
    if (callerSignal) {
      if (callerSignal.aborted) {
        onCallerAbort();
      } else {
        callerSignal.addEventListener("abort", onCallerAbort, { once: true });
      }
    }
    return {
      signal: controller.signal,
      cleanup: () => {
        if (timer !== null) clearTimeout(timer);
        callerSignal?.removeEventListener("abort", onCallerAbort);
      },
    };
  }

  /** Internal fetch wrapper with safe retry logic (idempotent methods only by default). */
  private async fetchWithRetry(
    path: string,
    init: RequestInit,
    requestOptions?: ApiRequestOptions,
  ): Promise<Response> {
    const url = joinUrl(this.baseUrl, path);
    const method = (init.method ?? "GET").toUpperCase();
    // Only auto-retry idempotent methods unless explicitly overridden per request
    const maxRetries = Math.max(
      0,
      requestOptions?.retries ?? (IDEMPOTENT_METHODS.has(method) ? this.retries : 0),
    );
    const { signal, cleanup } = this.createSignal(requestOptions);

    try {
      let lastError: unknown;
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
          const res = await fetch(url, { ...init, signal });
          // Retry on 5xx errors or 429 Too Many Requests
          if (!res.ok && (res.status >= 500 || res.status === 429) && attempt < maxRetries) {
            // Guard headers.get for lightweight Response test mocks without a Headers instance
            const retryAfterHeader =
              typeof res.headers?.get === "function" ? res.headers.get("retry-after") : null;
            const retryAfter = parseRetryAfterMs(retryAfterHeader, this.maxRetryDelay);
            // Release response body before sleeping and retrying to avoid connection leaks
            await res.body?.cancel().catch(() => undefined);
            const backoff = Math.min(this.retryDelay * Math.pow(2, attempt), this.maxRetryDelay);
            const jitter = Math.floor(Math.random() * Math.min(250, backoff * 0.25));
            await abortableSleep(retryAfter ?? backoff + jitter, signal);
            continue;
          }
          return res;
        } catch (error) {
          // Never retry intentionally aborted requests
          if (isAbortError(error) || signal?.aborted) {
            throw error;
          }
          lastError = error;
          if (attempt < maxRetries) {
            const backoff = Math.min(this.retryDelay * Math.pow(2, attempt), this.maxRetryDelay);
            const jitter = Math.floor(Math.random() * Math.min(250, backoff * 0.25));
            await abortableSleep(backoff + jitter, signal);
            continue;
          }
        }
      }
      throw lastError instanceof Error ? lastError : new Error("Request failed");
    } finally {
      cleanup();
    }
  }

  /** Type guard distinguishing ApiRequestOptions from a plain string headers record. */
  private isRequestOptions(
    value: Record<string, string> | ApiRequestOptions,
  ): value is ApiRequestOptions {
    const candidate = value as Record<string, unknown>;
    const optionKeys = new Set(["headers", "signal", "timeout", "retries"]);
    const keys = Object.keys(candidate);
    if (keys.length === 0) return false;
    // Plain headers records map every key to a string; ApiRequestOptions only contains known option types
    if (!keys.every((k) => optionKeys.has(k))) return false;
    if (
      "headers" in candidate &&
      (typeof candidate.headers !== "object" || candidate.headers === null)
    ) {
      return false;
    }
    if ("timeout" in candidate && typeof candidate.timeout !== "number") return false;
    if ("retries" in candidate && typeof candidate.retries !== "number") return false;
    if ("signal" in candidate && typeof candidate.signal !== "object") return false;
    return true;
  }

  /** Normalize backward-compatible Record<string, string> or ApiRequestOptions parameter. */
  private normalizeOptions(
    headersOrOptions?: Record<string, string> | ApiRequestOptions,
  ): ApiRequestOptions | undefined {
    if (!headersOrOptions) return undefined;
    if (this.isRequestOptions(headersOrOptions)) {
      return headersOrOptions;
    }
    return { headers: headersOrOptions };
  }

  async get<T>(
    path: string,
    headersOrOptions?: Record<string, string> | ApiRequestOptions,
  ): Promise<T> {
    const opts = this.normalizeOptions(headersOrOptions);
    const res = await this.fetchWithRetry(
      path,
      {
        method: "GET",
        headers: this.buildHeaders(undefined, opts?.headers),
        credentials: this.credentials,
      },
      opts,
    );
    if (!res.ok) return this.handleError(res, path);
    return this.parseResponse<T>(res);
  }

  async post<T>(path: string, body?: unknown, options?: ApiRequestOptions): Promise<T> {
    const hasBody = body !== undefined;
    const res = await this.fetchWithRetry(
      path,
      {
        method: "POST",
        headers: this.buildHeaders(hasBody ? "application/json" : undefined, options?.headers),
        credentials: this.credentials,
        body: hasBody ? JSON.stringify(body) : undefined,
      },
      options,
    );
    if (!res.ok) return this.handleError(res, path);
    return this.parseResponse<T>(res);
  }

  async put<T>(path: string, body?: unknown, options?: ApiRequestOptions): Promise<T> {
    const hasBody = body !== undefined;
    const res = await this.fetchWithRetry(
      path,
      {
        method: "PUT",
        headers: this.buildHeaders(hasBody ? "application/json" : undefined, options?.headers),
        credentials: this.credentials,
        body: hasBody ? JSON.stringify(body) : undefined,
      },
      options,
    );
    if (!res.ok) return this.handleError(res, path);
    return this.parseResponse<T>(res);
  }

  async patch<T>(path: string, body?: unknown, options?: ApiRequestOptions): Promise<T> {
    const hasBody = body !== undefined;
    const res = await this.fetchWithRetry(
      path,
      {
        method: "PATCH",
        headers: this.buildHeaders(hasBody ? "application/json" : undefined, options?.headers),
        credentials: this.credentials,
        body: hasBody ? JSON.stringify(body) : undefined,
      },
      options,
    );
    if (!res.ok) return this.handleError(res, path);
    return this.parseResponse<T>(res);
  }

  async delete<T>(path: string, body?: unknown, options?: ApiRequestOptions): Promise<T> {
    const hasBody = body !== undefined;
    const res = await this.fetchWithRetry(
      path,
      {
        method: "DELETE",
        headers: this.buildHeaders(hasBody ? "application/json" : undefined, options?.headers),
        credentials: this.credentials,
        body: hasBody ? JSON.stringify(body) : undefined,
      },
      options,
    );
    if (!res.ok) return this.handleError(res, path);
    return this.parseResponse<T>(res);
  }

  async upload<T>(path: string, formData: FormData, options?: ApiRequestOptions): Promise<T> {
    // Strip any Content-Type header so browser sets multipart boundary automatically
    const res = await this.fetchWithRetry(
      path,
      {
        method: "POST",
        headers: this.buildHeaders(undefined, options?.headers, true),
        credentials: this.credentials,
        body: formData,
      },
      options,
    );
    if (!res.ok) return this.handleError(res, path);
    return this.parseResponse<T>(res);
  }
}
