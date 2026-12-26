"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/server/index.ts
var server_exports = {};
__export(server_exports, {
  AppError: () => AppError,
  BadRequestError: () => BadRequestError,
  ConflictError: () => ConflictError,
  ForbiddenError: () => ForbiddenError,
  InternalServerError: () => InternalServerError,
  NotFoundError: () => NotFoundError,
  TooManyRequestsError: () => TooManyRequestsError,
  UnauthorizedError: () => UnauthorizedError,
  UnprocessableEntityError: () => UnprocessableEntityError,
  assertSafeUrl: () => assertSafeUrl,
  createCorsDelegate: () => createCorsDelegate,
  createMemoryRateLimiter: () => createMemoryRateLimiter,
  extractClientIp: () => extractClientIp,
  isCorsOriginAllowed: () => isCorsOriginAllowed,
  isPrivateOrReservedIp: () => isPrivateOrReservedIp,
  isValidSlackWebhookUrl: () => isValidSlackWebhookUrl,
  parseAllowedOrigins: () => parseAllowedOrigins,
  resolveJwtSecret: () => resolveJwtSecret,
  safeFetch: () => safeFetch,
  sendSlackWebhook: () => sendSlackWebhook
});
module.exports = __toCommonJS(server_exports);

// src/server/errors.ts
var AppError = class extends Error {
  statusCode;
  code;
  details;
  constructor(message, statusCode = 500, code = "INTERNAL_ERROR", details, options) {
    super(message, options);
    Object.setPrototypeOf(this, new.target.prototype);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    if (details !== void 0) {
      this.details = details;
    }
  }
  /** Serialize to a JSON-friendly object for API responses. */
  toJSON() {
    const base = {
      code: this.code,
      message: this.message
    };
    if (this.details !== void 0) {
      base.details = this.details;
    }
    return base;
  }
};
var BadRequestError = class extends AppError {
  constructor(message = "Bad Request", details, options) {
    super(message, 400, "BAD_REQUEST", details, options);
    this.name = "BadRequestError";
  }
};
var UnauthorizedError = class extends AppError {
  constructor(message = "Unauthorized", details, options) {
    super(message, 401, "UNAUTHORIZED", details, options);
    this.name = "UnauthorizedError";
  }
};
var ForbiddenError = class extends AppError {
  constructor(message = "Forbidden", details, options) {
    super(message, 403, "FORBIDDEN", details, options);
    this.name = "ForbiddenError";
  }
};
var NotFoundError = class extends AppError {
  constructor(message = "Not Found", details, options) {
    super(message, 404, "NOT_FOUND", details, options);
    this.name = "NotFoundError";
  }
};
var ConflictError = class extends AppError {
  constructor(message = "Conflict", details, options) {
    super(message, 409, "CONFLICT", details, options);
    this.name = "ConflictError";
  }
};
var UnprocessableEntityError = class extends AppError {
  constructor(message = "Unprocessable Entity", details, options) {
    super(message, 422, "UNPROCESSABLE_ENTITY", details, options);
    this.name = "UnprocessableEntityError";
  }
};
var TooManyRequestsError = class extends AppError {
  constructor(message = "Too Many Requests", details, options) {
    super(message, 429, "TOO_MANY_REQUESTS", details, options);
    this.name = "TooManyRequestsError";
  }
};
var InternalServerError = class extends AppError {
  constructor(message = "Internal Server Error", details, options) {
    super(message, 500, "INTERNAL_ERROR", details, options);
    this.name = "InternalServerError";
  }
};

// src/server/security.ts
var import_node_crypto = __toESM(require("crypto"), 1);
var import_promises = __toESM(require("dns/promises"), 1);
var import_node_http = __toESM(require("http"), 1);
var import_node_https = __toESM(require("https"), 1);
var import_node_net = __toESM(require("net"), 1);
var NATIVE_FETCH = globalThis.fetch;
var WEAK_JWT_SECRETS = /* @__PURE__ */ new Set([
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
  "1234567890123456"
]);
var REDIRECT_STATUSES = /* @__PURE__ */ new Set([301, 302, 303, 307, 308]);
var SENSITIVE_REDIRECT_HEADERS = /* @__PURE__ */ new Set(["authorization", "cookie", "proxy-authorization"]);
function isWeakJwtSecret(secret) {
  const lower = secret.toLowerCase();
  if (WEAK_JWT_SECRETS.has(lower)) return true;
  if (new Set(lower).size <= 2) return true;
  return false;
}
function resolveJwtSecret(envSecret, nodeEnv = process.env.NODE_ENV) {
  const trimmed = envSecret?.trim();
  const isProd = nodeEnv?.toLowerCase() === "production";
  if (trimmed && trimmed.length >= 16) {
    if (isProd && isWeakJwtSecret(trimmed)) {
      throw new Error(
        "FATAL: JWT_SECRET uses a weak or placeholder value. Configure a strong random secret in production."
      );
    }
    if (isProd && trimmed.length < 32) {
      console.warn(
        "[zCore/security] JWT_SECRET is shorter than 32 characters; consider rotating to >= 32 random bytes."
      );
    }
    return trimmed;
  }
  if (isProd) {
    throw new Error(
      "FATAL: JWT_SECRET environment variable must be set (at least 16 characters) in production."
    );
  }
  if (trimmed) {
    return trimmed;
  }
  if (nodeEnv !== "test") {
    console.warn(
      "[zCore/security] JWT_SECRET is not set; using an ephemeral random secret (sessions will reset on restart)."
    );
  }
  return import_node_crypto.default.randomBytes(32).toString("hex");
}
function parseIpv4ToUint32(ip) {
  if (!import_node_net.default.isIPv4(ip)) return null;
  const parts = ip.split(".").map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return null;
  }
  const [a = 0, b = 0, c = 0, d = 0] = parts;
  return (a << 24 | b << 16 | c << 8 | d) >>> 0;
}
function isPrivateOrReservedIpv4Uint32(ip) {
  const a = ip >>> 24 & 255;
  const b = ip >>> 16 & 255;
  const c = ip >>> 8 & 255;
  if (a === 0) return true;
  if (a === 10) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 0 && c === 0) return true;
  if (a === 192 && b === 0 && c === 2) return true;
  if (a === 192 && b === 88 && c === 99) return true;
  if (a === 192 && b === 168) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51 && c === 100) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  if (a >= 224) return true;
  return false;
}
function parseIpv6ToBigInt(ip) {
  if (!import_node_net.default.isIPv6(ip)) return null;
  let working = ip;
  const lastColon = working.lastIndexOf(":");
  if (lastColon !== -1 && working.slice(lastColon + 1).includes(".")) {
    const v4Str = working.slice(lastColon + 1);
    const v4 = parseIpv4ToUint32(v4Str);
    if (v4 === null) return null;
    const hi = (v4 >>> 16 & 65535).toString(16);
    const lo = (v4 & 65535).toString(16);
    working = `${working.slice(0, lastColon)}:${hi}:${lo}`;
  }
  const halves = working.split("::");
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(":").filter(Boolean) : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":").filter(Boolean) : [];
  let groups;
  if (halves.length === 2) {
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return null;
    groups = [...left, ...Array(missing).fill("0"), ...right];
  } else {
    if (left.length !== 8) return null;
    groups = left;
  }
  let result = 0n;
  for (const group of groups) {
    if (!/^[0-9a-f]{1,4}$/i.test(group)) return null;
    result = result << 16n | BigInt(Number.parseInt(group, 16));
  }
  return result;
}
function isPrivateOrReservedIp(rawIp) {
  const cleaned = rawIp.trim().replace(/^\[|\]$/g, "").split("%")[0]?.toLowerCase() ?? "";
  if (!cleaned) return true;
  const ipType = import_node_net.default.isIP(cleaned);
  if (ipType === 4) {
    const v4 = parseIpv4ToUint32(cleaned);
    return v4 === null ? true : isPrivateOrReservedIpv4Uint32(v4);
  }
  if (ipType === 6) {
    const v6 = parseIpv6ToBigInt(cleaned);
    if (v6 === null) return true;
    if (v6 === 0n || v6 === 1n) return true;
    const top96 = v6 >> 32n;
    const low32 = Number(v6 & 0xffffffffn);
    if (top96 === 0n) return true;
    if (top96 === 0xffffn || top96 === 0xffff00000000n) {
      return isPrivateOrReservedIpv4Uint32(low32);
    }
    if (top96 === 0x0064ff9b0000000000000000n) {
      return isPrivateOrReservedIpv4Uint32(low32);
    }
    if (v6 >> 80n === 0x0064ff9b0001n) return true;
    if (v6 >> 64n === 0x0100000000000000n) return true;
    const top32 = v6 >> 96n;
    if (top32 === 0x20010000n || top32 === 0x20010db8n) return true;
    if (v6 >> 80n === 0x200100020000n) return true;
    if (v6 >> 112n === 0x2002n) {
      const embeddedV4 = Number(v6 >> 80n & 0xffffffffn);
      return isPrivateOrReservedIpv4Uint32(embeddedV4);
    }
    if (v6 >> 121n === 0x7en) return true;
    if (v6 >> 118n === 0x3fan) return true;
    if (v6 >> 118n === 0x3fbn) return true;
    if (v6 >> 120n === 0xffn) return true;
    return false;
  }
  return true;
}
async function resolveSafeTarget(rawUrl, allowLocal = false) {
  let parsed;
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
  const literalType = import_node_net.default.isIP(literalIp);
  if (literalType !== 0) {
    if (isPrivateOrReservedIp(literalIp)) {
      throw new Error("ERR_PRIVATE_IP_FORBIDDEN");
    }
    return { url: parsed, address: literalIp, family: literalType === 6 ? 6 : 4 };
  }
  let addresses;
  try {
    addresses = await import_promises.default.lookup(host, { all: true });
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
    family: primary?.family === 6 ? 6 : 4
  };
}
async function assertSafeUrl(rawUrl, allowLocal = false) {
  const target = await resolveSafeTarget(rawUrl, allowLocal);
  return target.url;
}
function createDeadlineSignal(timeoutMs, callerSignal) {
  const controller = new AbortController();
  const timer = setTimeout(
    () => {
      controller.abort(
        new DOMException("The operation was aborted due to timeout", "TimeoutError")
      );
    },
    Math.max(1, timeoutMs)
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
    }
  };
}
async function serializeBody(body) {
  if (body === null || body === void 0) return void 0;
  if (typeof body === "string") return Buffer.from(body, "utf8");
  if (body instanceof Uint8Array) return Buffer.from(body.buffer, body.byteOffset, body.byteLength);
  if (body instanceof ArrayBuffer) return Buffer.from(body);
  if (body instanceof URLSearchParams) return Buffer.from(body.toString(), "utf8");
  const arrayBuf = await new Response(body).arrayBuffer();
  return Buffer.from(arrayBuf);
}
async function pinnedNodeRequest(target, method, headers, body, signal, maxResponseBytes) {
  const bodyBuf = await serializeBody(body);
  const isHttps = target.url.protocol === "https:";
  const transport = isHttps ? import_node_https.default : import_node_http.default;
  const headerObj = {};
  headers.forEach((value, key) => {
    headerObj[key] = value;
  });
  if (bodyBuf !== void 0 && !headers.has("content-length")) {
    headerObj["content-length"] = String(bodyBuf.byteLength);
  }
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(
        signal.reason instanceof Error ? signal.reason : new DOMException("Aborted", "AbortError")
      );
      return;
    }
    const pinnedAddress = target.address;
    const pinnedFamily = target.family ?? 4;
    const pinnedLookup = (_hostname, opts, cb) => {
      if (typeof opts === "function") {
        opts(
          null,
          pinnedAddress ?? target.url.hostname,
          pinnedFamily
        );
        return;
      }
      if (opts && typeof opts === "object" && opts.all) {
        cb(null, [{ address: pinnedAddress ?? target.url.hostname, family: pinnedFamily }]);
        return;
      }
      cb(null, pinnedAddress ?? target.url.hostname, pinnedFamily);
    };
    const reqOptions = {
      protocol: target.url.protocol,
      hostname: target.url.hostname,
      port: target.url.port ? Number(target.url.port) : isHttps ? 443 : 80,
      path: `${target.url.pathname}${target.url.search}`,
      method,
      headers: headerObj,
      lookup: pinnedAddress ? pinnedLookup : void 0,
      servername: isHttps && !import_node_net.default.isIP(target.url.hostname) ? target.url.hostname : void 0,
      signal
    };
    const req = transport.request(reqOptions, (res) => {
      const status = res.statusCode ?? 500;
      const responseHeaders = new Headers();
      for (const [k, v] of Object.entries(res.headers)) {
        if (Array.isArray(v)) {
          for (const item of v) responseHeaders.append(k, item);
        } else if (v !== void 0) {
          responseHeaders.set(k, v);
        }
      }
      if (REDIRECT_STATUSES.has(status) || status === 204 || status === 205 || status === 304) {
        res.resume();
        resolve(
          new Response(null, {
            status,
            statusText: res.statusMessage ?? "",
            headers: responseHeaders
          })
        );
        return;
      }
      const chunks = [];
      let totalBytes = 0;
      res.on("data", (chunk) => {
        totalBytes += chunk.byteLength;
        if (maxResponseBytes !== void 0 && totalBytes > maxResponseBytes) {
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
            headers: responseHeaders
          })
        );
      });
      res.on("error", reject);
    });
    req.on("error", reject);
    if (bodyBuf !== void 0) {
      req.write(bodyBuf);
    }
    req.end();
  });
}
async function safeFetch(rawUrl, options = {}) {
  const {
    allowLocal = false,
    maxRedirects = 3,
    timeoutMs = 1e4,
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
      const res = usePinnedTransport ? await pinnedNodeRequest(
        target,
        currentMethod,
        currentHeaders,
        currentBody,
        signal,
        maxResponseBytes
      ) : await fetch(target.url.toString(), {
        ...fetchInit,
        method: currentMethod,
        headers: currentHeaders,
        body: currentBody,
        redirect: "manual",
        signal
      });
      if (REDIRECT_STATUSES.has(res.status)) {
        const location = res.headers.get("location");
        if (!location) return res;
        await res.body?.cancel().catch(() => void 0);
        if (hop === maxRedirects) {
          throw new Error("ERR_TOO_MANY_REDIRECTS");
        }
        const nextUrl = new URL(location, target.url);
        if (nextUrl.origin !== target.url.origin) {
          const sanitizedHeaders = new Headers();
          currentHeaders.forEach((value, key) => {
            if (!SENSITIVE_REDIRECT_HEADERS.has(key.toLowerCase())) {
              sanitizedHeaders.set(key, value);
            }
          });
          currentHeaders = sanitizedHeaders;
        }
        if (res.status === 303 || (res.status === 301 || res.status === 302) && currentMethod === "POST") {
          if (currentMethod !== "GET" && currentMethod !== "HEAD") {
            currentMethod = "GET";
          }
          currentBody = void 0;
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

// src/server/cors.ts
function isCorsOriginAllowed(origin, requestHost, allowedOrigins, options = {}) {
  if (!origin) return true;
  if (allowedOrigins.includes(origin)) return true;
  if (!requestHost) return false;
  try {
    const parsedOrigin = new URL(origin);
    if (parsedOrigin.protocol !== "http:" && parsedOrigin.protocol !== "https:") {
      return false;
    }
    if (options.requestProtocol) {
      const normalizedProto = options.requestProtocol.endsWith(":") ? options.requestProtocol.toLowerCase() : `${options.requestProtocol.toLowerCase()}:`;
      if (parsedOrigin.protocol !== normalizedProto) {
        return false;
      }
    }
    return parsedOrigin.host.toLowerCase() === requestHost.trim().toLowerCase();
  } catch {
    return false;
  }
}
function parseAllowedOrigins(raw) {
  if (!raw) return [];
  return raw.split(",").map((item) => item.trim().replace(/\/+$/, "")).filter(Boolean);
}
function createCorsDelegate(allowedOrigins, options = {}) {
  const { trustProxy = false, credentials = true } = options;
  return (req, callback) => {
    const origin = req.header("Origin");
    const forwardedHost = trustProxy ? req.header("X-Forwarded-Host")?.split(",")[0]?.trim() : void 0;
    const requestHost = forwardedHost && forwardedHost.length > 0 ? forwardedHost : req.header("Host");
    const forwardedProto = trustProxy ? req.header("X-Forwarded-Proto")?.split(",")[0]?.trim() : void 0;
    const requestProtocol = forwardedProto && forwardedProto.length > 0 ? forwardedProto : req.protocol;
    if (isCorsOriginAllowed(origin, requestHost, allowedOrigins, { requestProtocol })) {
      callback(null, { origin: true, credentials });
      return;
    }
    callback(null, { origin: false, credentials });
  };
}

// src/server/slack.ts
function isValidSlackWebhookUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === "https:" && parsed.hostname === "hooks.slack.com" && parsed.pathname.startsWith("/services/") && parsed.pathname.length > "/services/".length;
  } catch {
    return false;
  }
}
async function sendSlackWebhook(webhookUrl, payload, options = {}) {
  const trimmed = webhookUrl.trim();
  if (!isValidSlackWebhookUrl(trimmed)) {
    throw new Error("ERR_INVALID_SLACK_WEBHOOK_URL");
  }
  return safeFetch(trimmed, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    maxRedirects: 0,
    timeoutMs: options.timeoutMs ?? 1e4
  });
}

// src/server/rateLimit.ts
function extractClientIp(headers, remoteAddress, trustProxy = false) {
  const readHeader = (name) => {
    if (typeof headers.get === "function") {
      return headers.get(name) ?? void 0;
    }
    const record = headers;
    const lower = name.toLowerCase();
    for (const [key, val] of Object.entries(record)) {
      if (key.toLowerCase() === lower) {
        return Array.isArray(val) ? val[0] : val;
      }
    }
    return void 0;
  };
  if (trustProxy) {
    const cfIp = readHeader("cf-connecting-ip")?.trim();
    if (cfIp) return cfIp;
    const realIp = readHeader("x-real-ip")?.trim();
    if (realIp) return realIp;
    const forwarded = readHeader("x-forwarded-for");
    if (forwarded) {
      const hops = forwarded.split(",").map((h) => h.trim()).filter(Boolean);
      const trustedHop = hops[hops.length - 1];
      if (trustedHop) return trustedHop;
    }
  }
  const trimmedRemote = remoteAddress?.trim();
  return trimmedRemote && trimmedRemote.length > 0 ? trimmedRemote : "unknown";
}
function createMemoryRateLimiter(options) {
  const windowMs = Math.max(1e3, options.windowMs);
  const max = Math.max(1, options.max);
  const maxEntries = Math.max(100, options.maxEntries ?? 1e4);
  const entries = /* @__PURE__ */ new Map();
  const prune = (now) => {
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
    Math.min(windowMs, 6e4)
  );
  cleanupTimer.unref?.();
  return {
    check(key, now = Date.now()) {
      let entry = entries.get(key);
      if (!entry || now >= entry.resetAt) {
        if (entries.size >= maxEntries) {
          prune(now);
          if (entries.size >= maxEntries) {
            const oldestKey = entries.keys().next().value;
            if (oldestKey !== void 0) {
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
      const retryAfterSeconds = allowed ? 0 : Math.max(1, Math.ceil((entry.resetAt - now) / 1e3));
      return { allowed, remaining, resetAt: entry.resetAt, retryAfterSeconds };
    },
    reset(key) {
      if (key === void 0) {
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
    }
  };
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  AppError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  InternalServerError,
  NotFoundError,
  TooManyRequestsError,
  UnauthorizedError,
  UnprocessableEntityError,
  assertSafeUrl,
  createCorsDelegate,
  createMemoryRateLimiter,
  extractClientIp,
  isCorsOriginAllowed,
  isPrivateOrReservedIp,
  isValidSlackWebhookUrl,
  parseAllowedOrigins,
  resolveJwtSecret,
  safeFetch,
  sendSlackWebhook
});
//# sourceMappingURL=index.cjs.map