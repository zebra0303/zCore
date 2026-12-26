import crypto from "node:crypto";
import dns from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import net from "node:net";

// Capture original global fetch at module load to detect test stubs/spies
const NATIVE_FETCH = globalThis.fetch;

const WEAK_JWT_SECRETS = new Set([
  "please-change-this",
  "change-me",
  "change-me-in-production",
  "changeme",
  "secret",
  "jwt-secret",
  "default-secret",
  "your-secret-key",
  "your-jwt-secret",
  "supersecret",
  "password",
  "1234567890123456",
]);

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const SENSITIVE_REDIRECT_HEADERS = new Set(["authorization", "cookie", "proxy-authorization"]);

function isWeakJwtSecret(secret: string): boolean {
  const lower = secret.toLowerCase();
  if (WEAK_JWT_SECRETS.has(lower)) return true;
  // Reject low-entropy secrets composed of a single repeated character (e.g. "0000000000000000")
  if (new Set(lower).size <= 2) return true;
  return false;
}

/**
 * Resolve JWT signing secret with fail-fast protection in production.
 * Rejects weak placeholder secrets in production and generates an ephemeral
 * random secret in non-production environments.
 */
export function resolveJwtSecret(
  envSecret: string | undefined,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): string {
  const trimmed = envSecret?.trim();
  const isProd = nodeEnv?.toLowerCase() === "production";

  if (trimmed && trimmed.length >= 16) {
    if (isProd && isWeakJwtSecret(trimmed)) {
      throw new Error(
        "FATAL: JWT_SECRET uses a weak or placeholder value. Configure a strong random secret in production.",
      );
    }
    if (isProd && trimmed.length < 32) {
      // Warn without breaking existing 16-31 char production secrets; HS256 recommends >= 32 bytes
      console.warn(
        "[zCore/security] JWT_SECRET is shorter than 32 characters; consider rotating to >= 32 random bytes.",
      );
    }
    return trimmed;
  }

  if (isProd) {
    throw new Error(
      "FATAL: JWT_SECRET environment variable must be set (at least 16 characters) in production.",
    );
  }

  if (trimmed) {
    return trimmed;
  }

  if (nodeEnv !== "test") {
    console.warn(
      "[zCore/security] JWT_SECRET is not set; using an ephemeral random secret (sessions will reset on restart).",
    );
  }
  return crypto.randomBytes(32).toString("hex");
}

function parseIpv4ToUint32(ip: string): number | null {
  if (!net.isIPv4(ip)) return null;
  const parts = ip.split(".").map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return null;
  }
  const [a = 0, b = 0, c = 0, d = 0] = parts;
  return ((a << 24) | (b << 16) | (c << 8) | d) >>> 0;
}

/**
 * Check all RFC 6890 IPv4 special-purpose / private / reserved ranges.
 */
function isPrivateOrReservedIpv4Uint32(ip: number): boolean {
  const a = (ip >>> 24) & 0xff;
  const b = (ip >>> 16) & 0xff;
  const c = (ip >>> 8) & 0xff;

  if (a === 0) return true; // 0.0.0.0/8 ("This host")
  if (a === 10) return true; // 10.0.0.0/8 (RFC1918)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT RFC6598)
  if (a === 127) return true; // 127.0.0.0/8 (Loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (Link-Local / Cloud Metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC1918)
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24 (IETF Protocol Assignments)
  if (a === 192 && b === 0 && c === 2) return true; // 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 88 && c === 99) return true; // 192.88.99.0/24 (6to4 Relay Anycast)
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC1918)
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 (Benchmarking)
  if (a === 198 && b === 51 && c === 100) return true; // 198.51.100.0/24 (TEST-NET-2)
  if (a === 203 && b === 0 && c === 113) return true; // 203.0.113.0/24 (TEST-NET-3)
  if (a >= 224) return true; // 224.0.0.0/4 Multicast & 240.0.0.0/4 Reserved/Broadcast
  return false;
}

/**
 * Parse a validated IPv6 string (including :: compression and embedded dotted-quad IPv4)
 * into a canonical 128-bit unsigned BigInt.
 */
function parseIpv6ToBigInt(ip: string): bigint | null {
  if (!net.isIPv6(ip)) return null;

  let working = ip;
  // Convert embedded dotted-quad IPv4 suffix (e.g. ::ffff:127.0.0.1 or 64:ff9b::127.0.0.1) to 2 hextets
  const lastColon = working.lastIndexOf(":");
  if (lastColon !== -1 && working.slice(lastColon + 1).includes(".")) {
    const v4Str = working.slice(lastColon + 1);
    const v4 = parseIpv4ToUint32(v4Str);
    if (v4 === null) return null;
    const hi = ((v4 >>> 16) & 0xffff).toString(16);
    const lo = (v4 & 0xffff).toString(16);
    working = `${working.slice(0, lastColon)}:${hi}:${lo}`;
  }

  const halves = working.split("::");
  if (halves.length > 2) return null;

  const left = halves[0] ? halves[0].split(":").filter(Boolean) : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":").filter(Boolean) : [];

  let groups: string[];
  if (halves.length === 2) {
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return null;
    groups = [...left, ...Array<string>(missing).fill("0"), ...right];
  } else {
    if (left.length !== 8) return null;
    groups = left;
  }

  let result = 0n;
  for (const group of groups) {
    if (!/^[0-9a-f]{1,4}$/i.test(group)) return null;
    result = (result << 16n) | BigInt(Number.parseInt(group, 16));
  }
  return result;
}

/**
 * Determine whether an IPv4 or IPv6 address belongs to a private, loopback,
 * link-local, CGNAT, NAT64/6to4-private, multicast, documentation, or unspecified range.
 */
export function isPrivateOrReservedIp(rawIp: string): boolean {
  const cleaned =
    rawIp
      .trim()
      .replace(/^\[|\]$/g, "")
      .split("%")[0]
      ?.toLowerCase() ?? "";
  if (!cleaned) return true;

  const ipType = net.isIP(cleaned);
  if (ipType === 4) {
    const v4 = parseIpv4ToUint32(cleaned);
    return v4 === null ? true : isPrivateOrReservedIpv4Uint32(v4);
  }

  if (ipType === 6) {
    const v6 = parseIpv6ToBigInt(cleaned);
    if (v6 === null) return true;

    // Unspecified (::/128) and Loopback (::1/128)
    if (v6 === 0n || v6 === 1n) return true;

    const top96 = v6 >> 32n;
    const low32 = Number(v6 & 0xffffffffn);

    // IPv4-compatible IPv6 (::/96, deprecated RFC 4291) — block conservatively
    if (top96 === 0n) return true;

    // IPv4-mapped IPv6 (::ffff:0:0/96) & IPv4-translated (::ffff:0:0:0/96)
    if (top96 === 0xffffn || top96 === 0xffff00000000n) {
      return isPrivateOrReservedIpv4Uint32(low32);
    }

    // NAT64 well-known prefix (64:ff9b::/96, RFC 6052) -> inspect embedded IPv4
    if (top96 === 0x0064ff9b0000000000000000n) {
      return isPrivateOrReservedIpv4Uint32(low32);
    }

    // NAT64 local-use prefix (64:ff9b:1::/48, RFC 8215)
    if (v6 >> 80n === 0x0064ff9b0001n) return true;

    // Discard-Only (100::/64, RFC 6666)
    if (v6 >> 64n === 0x0100000000000000n) return true;

    // Teredo (2001::/32) & Documentation (2001:db8::/32) & Benchmarking (2001:2::/48)
    const top32 = v6 >> 96n;
    if (top32 === 0x20010000n || top32 === 0x20010db8n) return true;
    if (v6 >> 80n === 0x200100020000n) return true;

    // 6to4 (2002::/16, RFC 3056) -> inspect embedded IPv4 in bits 16..47
    if (v6 >> 112n === 0x2002n) {
      const embeddedV4 = Number((v6 >> 80n) & 0xffffffffn);
      return isPrivateOrReservedIpv4Uint32(embeddedV4);
    }

    // ULA (fc00::/7)
    if (v6 >> 121n === 0x7en) return true;

    // Link-Local (fe80::/10)
    if (v6 >> 118n === 0x3fan) return true;

    // Deprecated Site-Local (fec0::/10)
    if (v6 >> 118n === 0x3fbn) return true;

    // Multicast (ff00::/8)
    if (v6 >> 120n === 0xffn) return true;

    return false;
  }

  // Unrecognized IP format is treated conservatively as unsafe
  return true;
}

export interface SafeFetchOptions extends RequestInit {
  /** Allow localhost/private IPs (for local development/tests only) */
  allowLocal?: boolean;
  /** Maximum number of HTTP redirects to follow (default: 3) */
  maxRedirects?: number;
  /** Total timeout across all redirect hops in milliseconds (default: 10000) */
  timeoutMs?: number;
  /** Optional response size cap in bytes when using pinned Node HTTP transport */
  maxResponseBytes?: number;
}

interface ResolvedTarget {
  url: URL;
  address?: string;
  family?: 4 | 6;
}

async function resolveSafeTarget(rawUrl: string, allowLocal = false): Promise<ResolvedTarget> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("ERR_INVALID_URL_FORMAT");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("ERR_INVALID_PROTOCOL");
  }

  if (allowLocal) return { url: parsed };

  const host = parsed.hostname.toLowerCase().replace(/\.+$/, "");
  if (host === "localhost" || host.endsWith(".localhost")) {
    throw new Error("ERR_LOCALHOST_FORBIDDEN");
  }

  const literalIp = host.replace(/^\[|\]$/g, "");
  const literalType = net.isIP(literalIp);
  if (literalType !== 0) {
    if (isPrivateOrReservedIp(literalIp)) {
      throw new Error("ERR_PRIVATE_IP_FORBIDDEN");
    }
    return { url: parsed, address: literalIp, family: literalType === 6 ? 6 : 4 };
  }

  // Resolve DNS records and reject if any A/AAAA record points to a private/loopback IP
  let addresses: { address: string; family: number }[];
  try {
    addresses = await dns.lookup(host, { all: true });
  } catch {
    throw new Error("ERR_DNS_RESOLUTION_FAILED");
  }

  if (addresses.length === 0) {
    throw new Error("ERR_DNS_RESOLUTION_FAILED");
  }

  for (const record of addresses) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error("ERR_PRIVATE_IP_FORBIDDEN");
    }
  }

  const primary = addresses[0];
  return {
    url: parsed,
    address: primary?.address,
    family: primary?.family === 6 ? 6 : 4,
  };
}

/**
 * Validate a URL against SSRF by inspecting scheme, hostname, and DNS-resolved IP addresses.
 */
export async function assertSafeUrl(rawUrl: string, allowLocal = false): Promise<URL> {
  const target = await resolveSafeTarget(rawUrl, allowLocal);
  return target.url;
}

/** Combine caller AbortSignal with an overall timeout deadline without leaking timers. */
function createDeadlineSignal(
  timeoutMs: number,
  callerSignal?: AbortSignal | null,
): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(
    () => {
      controller.abort(
        new DOMException("The operation was aborted due to timeout", "TimeoutError"),
      );
    },
    Math.max(1, timeoutMs),
  );
  timer.unref?.();

  const onCallerAbort = () => {
    controller.abort(callerSignal?.reason ?? new DOMException("Aborted", "AbortError"));
  };
  if (callerSignal) {
    if (callerSignal.aborted) {
      clearTimeout(timer);
      controller.abort(callerSignal.reason ?? new DOMException("Aborted", "AbortError"));
    } else {
      callerSignal.addEventListener("abort", onCallerAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      callerSignal?.removeEventListener("abort", onCallerAbort);
    },
  };
}

/** Convert BodyInit to Buffer for pinned Node http/https requests. */
async function serializeBody(body: BodyInit | null | undefined): Promise<Buffer | undefined> {
  if (body === null || body === undefined) return undefined;
  if (typeof body === "string") return Buffer.from(body, "utf8");
  if (body instanceof Uint8Array) return Buffer.from(body.buffer, body.byteOffset, body.byteLength);
  if (body instanceof ArrayBuffer) return Buffer.from(body);
  if (body instanceof URLSearchParams) return Buffer.from(body.toString(), "utf8");
  // Fallback for Blob / FormData / ReadableStream via standard Response encoder
  const arrayBuf = await new Response(body).arrayBuffer();
  return Buffer.from(arrayBuf);
}

/**
 * Execute an HTTP(S) request pinned directly to a pre-validated IP address to eliminate
 * DNS rebinding (TOCTOU) while preserving Host header and TLS SNI servername.
 */
async function pinnedNodeRequest(
  target: ResolvedTarget,
  method: string,
  headers: Headers,
  body: BodyInit | null | undefined,
  signal: AbortSignal,
  maxResponseBytes?: number,
): Promise<Response> {
  const bodyBuf = await serializeBody(body);
  const isHttps = target.url.protocol === "https:";
  const transport = isHttps ? https : http;
  const headerObj: Record<string, string> = {};
  headers.forEach((value, key) => {
    headerObj[key] = value;
  });
  if (bodyBuf !== undefined && !headers.has("content-length")) {
    headerObj["content-length"] = String(bodyBuf.byteLength);
  }

  return new Promise<Response>((resolve, reject) => {
    if (signal.aborted) {
      reject(
        signal.reason instanceof Error ? signal.reason : new DOMException("Aborted", "AbortError"),
      );
      return;
    }

    const pinnedAddress = target.address;
    const pinnedFamily = target.family ?? 4;

    // Pin DNS lookup directly to the validated IP so a second DNS query cannot rebind to a private IP
    const pinnedLookup: http.RequestOptions["lookup"] = (_hostname, opts, cb) => {
      if (typeof opts === "function") {
        (opts as (err: NodeJS.ErrnoException | null, addr: string, fam: number) => void)(
          null,
          pinnedAddress ?? target.url.hostname,
          pinnedFamily,
        );
        return;
      }
      if (opts && typeof opts === "object" && opts.all) {
        cb(null, [{ address: pinnedAddress ?? target.url.hostname, family: pinnedFamily }]);
        return;
      }
      cb(null, pinnedAddress ?? target.url.hostname, pinnedFamily);
    };

    const reqOptions: https.RequestOptions = {
      protocol: target.url.protocol,
      hostname: target.url.hostname,
      port: target.url.port ? Number(target.url.port) : isHttps ? 443 : 80,
      path: `${target.url.pathname}${target.url.search}`,
      method,
      headers: headerObj,
      lookup: pinnedAddress ? pinnedLookup : undefined,
      servername: isHttps && !net.isIP(target.url.hostname) ? target.url.hostname : undefined,
      signal,
    };

    const req = transport.request(reqOptions, (res) => {
      const status = res.statusCode ?? 500;
      const responseHeaders = new Headers();
      for (const [k, v] of Object.entries(res.headers)) {
        if (Array.isArray(v)) {
          for (const item of v) responseHeaders.append(k, item);
        } else if (v !== undefined) {
          responseHeaders.set(k, v);
        }
      }

      // Redirect and null-body statuses should not buffer response bodies
      if (REDIRECT_STATUSES.has(status) || status === 204 || status === 205 || status === 304) {
        res.resume();
        resolve(
          new Response(null, {
            status,
            statusText: res.statusMessage ?? "",
            headers: responseHeaders,
          }),
        );
        return;
      }

      const chunks: Buffer[] = [];
      let totalBytes = 0;

      res.on("data", (chunk: Buffer) => {
        totalBytes += chunk.byteLength;
        if (maxResponseBytes !== undefined && totalBytes > maxResponseBytes) {
          req.destroy(new Error("ERR_RESPONSE_TOO_LARGE"));
          return;
        }
        chunks.push(chunk);
      });
      res.on("end", () => {
        const payload = Buffer.concat(chunks);
        resolve(
          new Response(payload, {
            status,
            statusText: res.statusMessage ?? "",
            headers: responseHeaders,
          }),
        );
      });
      res.on("error", reject);
    });

    req.on("error", reject);
    if (bodyBuf !== undefined) {
      req.write(bodyBuf);
    }
    req.end();
  });
}

/**
 * SSRF-hardened fetch wrapper that validates DNS-resolved IPs, pins resolved IPs against
 * DNS rebinding in Node.js, strips sensitive credentials on cross-origin redirects, and
 * re-validates every redirect hop under a single total timeout deadline.
 */
export async function safeFetch(rawUrl: string, options: SafeFetchOptions = {}): Promise<Response> {
  const {
    allowLocal = false,
    maxRedirects = 3,
    timeoutMs = 10000,
    maxResponseBytes,
    ...fetchInit
  } = options;

  const { signal, cleanup } = createDeadlineSignal(timeoutMs, fetchInit.signal);
  const usePinnedTransport = !allowLocal && globalThis.fetch === NATIVE_FETCH;

  let currentUrl = rawUrl;
  let currentMethod = (fetchInit.method ?? "GET").toUpperCase();
  let currentBody = fetchInit.body;
  let currentHeaders = new Headers(fetchInit.headers);

  try {
    for (let hop = 0; hop <= maxRedirects; hop++) {
      const target = await resolveSafeTarget(currentUrl, allowLocal);

      const res = usePinnedTransport
        ? await pinnedNodeRequest(
            target,
            currentMethod,
            currentHeaders,
            currentBody,
            signal,
            maxResponseBytes,
          )
        : await fetch(target.url.toString(), {
            ...fetchInit,
            method: currentMethod,
            headers: currentHeaders,
            body: currentBody,
            redirect: "manual",
            signal,
          });

      if (REDIRECT_STATUSES.has(res.status)) {
        const location = res.headers.get("location");
        if (!location) return res;

        // Release underlying socket/stream before following redirect
        await res.body?.cancel().catch(() => undefined);

        if (hop === maxRedirects) {
          throw new Error("ERR_TOO_MANY_REDIRECTS");
        }

        const nextUrl = new URL(location, target.url);

        // Strip sensitive credentials when redirecting to a different origin (RFC 9110)
        if (nextUrl.origin !== target.url.origin) {
          const sanitizedHeaders = new Headers();
          currentHeaders.forEach((value, key) => {
            if (!SENSITIVE_REDIRECT_HEADERS.has(key.toLowerCase())) {
              sanitizedHeaders.set(key, value);
            }
          });
          currentHeaders = sanitizedHeaders;
        }

        // Convert POST -> GET on 301/302 and any non-GET/HEAD -> GET on 303
        if (
          res.status === 303 ||
          ((res.status === 301 || res.status === 302) && currentMethod === "POST")
        ) {
          if (currentMethod !== "GET" && currentMethod !== "HEAD") {
            currentMethod = "GET";
          }
          currentBody = undefined;
          currentHeaders.delete("content-type");
          currentHeaders.delete("content-length");
        }

        currentUrl = nextUrl.toString();
        continue;
      }

      return res;
    }

    throw new Error("ERR_TOO_MANY_REDIRECTS");
  } finally {
    cleanup();
  }
}
