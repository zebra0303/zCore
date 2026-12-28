"use client";
"use strict";Object.defineProperty(exports, "__esModule", {value: true}); function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; } function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; } var _class;






var _chunkV57OBIVJcjs = require('../chunk-V57OBIVJ.cjs');

// src/client/stores/createToastStore.ts
var _zustand = require('zustand');
function createToastStore(options = {}) {
  const { duration = 3e3 } = options;
  const maxToasts = Math.max(1, Math.floor(_nullishCoalesce(options.maxToasts, () => ( 10))));
  const timers = /* @__PURE__ */ new Map();
  let counter = 0;
  return _zustand.create.call(void 0, (set) => ({
    toasts: [],
    showToast: (message, type = "info", durationOverride) => {
      const id = `toast-${++counter}-${Date.now().toString(36)}`;
      const effectiveDuration = _nullishCoalesce(durationOverride, () => ( duration));
      set((state) => {
        const next = [...state.toasts, { id, message, type }];
        if (next.length > maxToasts) {
          const evicted = next.splice(0, next.length - maxToasts);
          for (const t of evicted) {
            const existingTimer = timers.get(t.id);
            if (existingTimer) {
              clearTimeout(existingTimer);
              timers.delete(t.id);
            }
          }
        }
        return { toasts: next };
      });
      if (effectiveDuration > 0) {
        const timer = setTimeout(() => {
          timers.delete(id);
          set((state) => ({
            toasts: state.toasts.filter((t) => t.id !== id)
          }));
        }, effectiveDuration);
        timers.set(id, timer);
      }
      return id;
    },
    removeToast: (id) => {
      const timer = timers.get(id);
      if (timer) {
        clearTimeout(timer);
        timers.delete(id);
      }
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id)
      }));
    },
    clearToasts: () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
      set({ toasts: [] });
    }
  }));
}

// src/client/stores/createConfirmStore.ts

function createConfirmStore() {
  return _zustand.create.call(void 0, (set, get) => ({
    isOpen: false,
    message: "",
    resolve: null,
    confirm: (message) => {
      const pendingResolve = get().resolve;
      if (pendingResolve) {
        pendingResolve(false);
      }
      return new Promise((resolve) => {
        set({ isOpen: true, message, resolve });
      });
    },
    onConfirm: () => {
      const { resolve } = get();
      set({ isOpen: false, resolve: null });
      if (resolve) resolve(true);
    },
    onCancel: () => {
      const { resolve } = get();
      set({ isOpen: false, resolve: null });
      if (resolve) resolve(false);
    }
  }));
}

// src/client/hooks/useClickOutside.ts
var _react = require('react'); var _react2 = _interopRequireDefault(_react);
function useClickOutside(ref, handler, enabled = true) {
  const handlerRef = _react.useRef.call(void 0, handler);
  _react.useEffect.call(void 0, () => {
    handlerRef.current = handler;
  }, [handler]);
  _react.useEffect.call(void 0, () => {
    if (!enabled) return;
    const handleClickOutside = (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const el = ref.current;
      if (!el) return;
      const path = typeof e.composedPath === "function" ? e.composedPath() : null;
      if (_optionalChain([path, 'optionalAccess', _ => _.includes, 'call', _2 => _2(el)])) return;
      if (e.target instanceof Node && !el.contains(e.target)) {
        handlerRef.current();
      }
    };
    document.addEventListener("pointerdown", handleClickOutside);
    return () => {
      document.removeEventListener("pointerdown", handleClickOutside);
    };
  }, [ref, enabled]);
}

// src/client/lib/scrollLock.ts
var lockCount = 0;
var savedOverflow = null;
function lockBodyScroll() {
  if (typeof document === "undefined") {
    return () => void 0;
  }
  if (lockCount === 0) {
    savedOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  lockCount++;
  let unlocked = false;
  return () => {
    if (unlocked) return;
    unlocked = true;
    lockCount = Math.max(0, lockCount - 1);
    if (lockCount === 0) {
      document.body.style.overflow = _nullishCoalesce(savedOverflow, () => ( ""));
      savedOverflow = null;
    }
  };
}

// src/client/api/ApiClient.ts
var IDEMPOTENT_METHODS = /* @__PURE__ */ new Set(["GET", "HEAD", "OPTIONS"]);
function joinUrl(baseUrl, path) {
  if (!path) return baseUrl;
  if (/^https?:\/\//i.test(path)) return path;
  const cleanBase = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  if (path.startsWith("?")) return `${cleanBase}${path}`;
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${cleanBase}${cleanPath}`;
}
function abortableSleep(ms, signal) {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (_optionalChain([signal, 'optionalAccess', _3 => _3.aborted])) {
      reject(
        signal.reason instanceof Error ? signal.reason : new DOMException("Aborted", "AbortError")
      );
      return;
    }
    const timer = setTimeout(() => {
      _optionalChain([signal, 'optionalAccess', _4 => _4.removeEventListener, 'call', _5 => _5("abort", onAbort)]);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(
        _optionalChain([signal, 'optionalAccess', _6 => _6.reason]) instanceof Error ? signal.reason : new DOMException("Aborted", "AbortError")
      );
    };
    _optionalChain([signal, 'optionalAccess', _7 => _7.addEventListener, 'call', _8 => _8("abort", onAbort, { once: true })]);
  });
}
function parseRetryAfterMs(header, maxDelayMs) {
  if (!header) return null;
  const trimmed = header.trim();
  if (!trimmed) return null;
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1e3, maxDelayMs);
  }
  const dateMs = Date.parse(trimmed);
  if (!Number.isNaN(dateMs)) {
    return Math.min(Math.max(0, dateMs - Date.now()), maxDelayMs);
  }
  return null;
}
function setHeaderEntry(target, name, value) {
  target.set(name.toLowerCase(), [name, value]);
}
var ApiClient = class {
  
  
  
  
  
  
  
  constructor(options = {}) {
    this.baseUrl = _nullishCoalesce(options.baseUrl, () => ( "/api"));
    this.getAuthHeaders = _nullishCoalesce(options.getAuthHeaders, () => ( (() => ({}))));
    this.onUnauthorized = _nullishCoalesce(options.onUnauthorized, () => ( (() => {
    })));
    this.credentials = _nullishCoalesce(options.credentials, () => ( "include"));
    this.retries = Math.max(0, _nullishCoalesce(options.retries, () => ( 0)));
    this.retryDelay = Math.max(0, _nullishCoalesce(options.retryDelay, () => ( 1e3)));
    this.maxRetryDelay = Math.max(1e3, _nullishCoalesce(options.maxRetryDelay, () => ( 3e4)));
  }
  /** Build request headers case-insensitively without mutating caller objects. */
  buildHeaders(contentType, extraHeaders, omitContentType = false) {
    const entries = /* @__PURE__ */ new Map();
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
    if (omitContentType) {
      entries.delete("content-type");
    }
    if (!entries.has("accept")) {
      setHeaderEntry(entries, "Accept", "application/json");
    }
    const headers = {};
    for (const [originalName, value] of entries.values()) {
      headers[originalName] = value;
    }
    return headers;
  }
  /** Safely parse JSON response while tolerating 204/205, empty bodies, and lightweight test mocks. */
  async parseResponse(res) {
    const contentLength = typeof _optionalChain([res, 'access', _9 => _9.headers, 'optionalAccess', _10 => _10.get]) === "function" ? res.headers.get("content-length") : null;
    if (res.status === 204 || res.status === 205 || contentLength === "0") {
      return void 0;
    }
    if (typeof res.text === "function") {
      const text = await res.text();
      if (!text.trim()) {
        return void 0;
      }
      try {
        return JSON.parse(text);
      } catch (err) {
        throw new (0, _chunkV57OBIVJcjs.ApiError)("Invalid JSON response from server", res.status, void 0, {
          cause: err
        });
      }
    }
    return res.json();
  }
  /** Handle non-ok response: fire unauthorized callback if 401, then throw ApiError with details. */
  async handleError(res, path) {
    if (res.status === 401) {
      try {
        this.onUnauthorized(path);
      } catch (e2) {
      }
    }
    const fallback = `HTTP ${res.status}${res.statusText ? ` ${res.statusText}` : ""}`;
    const { message, details } = await _chunkV57OBIVJcjs.extractResponseError.call(void 0, res, fallback);
    throw new (0, _chunkV57OBIVJcjs.ApiError)(message, res.status, details);
  }
  /** Compose an AbortSignal from optional caller signal and timeout (with Safari <17.4 fallback). */
  createSignal(options) {
    const callerSignal = _optionalChain([options, 'optionalAccess', _11 => _11.signal]);
    const timeout = _optionalChain([options, 'optionalAccess', _12 => _12.timeout]) !== void 0 && options.timeout > 0 ? options.timeout : null;
    if (!callerSignal && timeout === null) {
      return { signal: void 0, cleanup: () => void 0 };
    }
    if (callerSignal && timeout === null) {
      return { signal: callerSignal, cleanup: () => void 0 };
    }
    if (!callerSignal && timeout !== null && typeof AbortSignal.timeout === "function") {
      return { signal: AbortSignal.timeout(timeout), cleanup: () => void 0 };
    }
    if (callerSignal && timeout !== null && typeof AbortSignal.any === "function" && typeof AbortSignal.timeout === "function") {
      return {
        signal: AbortSignal.any([callerSignal, AbortSignal.timeout(timeout)]),
        cleanup: () => void 0
      };
    }
    const controller = new AbortController();
    const timer = timeout !== null ? setTimeout(() => {
      controller.abort(new DOMException("Request timed out", "TimeoutError"));
    }, timeout) : null;
    const onCallerAbort = () => {
      controller.abort(_nullishCoalesce(_optionalChain([callerSignal, 'optionalAccess', _13 => _13.reason]), () => ( new DOMException("Aborted", "AbortError"))));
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
        _optionalChain([callerSignal, 'optionalAccess', _14 => _14.removeEventListener, 'call', _15 => _15("abort", onCallerAbort)]);
      }
    };
  }
  /** Internal fetch wrapper with safe retry logic (idempotent methods only by default). */
  async fetchWithRetry(path, init, requestOptions) {
    const url = joinUrl(this.baseUrl, path);
    const method = (_nullishCoalesce(init.method, () => ( "GET"))).toUpperCase();
    const maxRetries = Math.max(
      0,
      _nullishCoalesce(_optionalChain([requestOptions, 'optionalAccess', _16 => _16.retries]), () => ( (IDEMPOTENT_METHODS.has(method) ? this.retries : 0)))
    );
    const { signal, cleanup } = this.createSignal(requestOptions);
    try {
      let lastError;
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
          const res = await fetch(url, { ...init, signal });
          if (!res.ok && (res.status >= 500 || res.status === 429) && attempt < maxRetries) {
            const retryAfterHeader = typeof _optionalChain([res, 'access', _17 => _17.headers, 'optionalAccess', _18 => _18.get]) === "function" ? res.headers.get("retry-after") : null;
            const retryAfter = parseRetryAfterMs(retryAfterHeader, this.maxRetryDelay);
            await _optionalChain([res, 'access', _19 => _19.body, 'optionalAccess', _20 => _20.cancel, 'call', _21 => _21(), 'access', _22 => _22.catch, 'call', _23 => _23(() => void 0)]);
            const backoff = Math.min(this.retryDelay * Math.pow(2, attempt), this.maxRetryDelay);
            const jitter = Math.floor(Math.random() * Math.min(250, backoff * 0.25));
            await abortableSleep(_nullishCoalesce(retryAfter, () => ( backoff + jitter)), signal);
            continue;
          }
          return res;
        } catch (error) {
          if (_chunkV57OBIVJcjs.isAbortError.call(void 0, error) || _optionalChain([signal, 'optionalAccess', _24 => _24.aborted])) {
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
  isRequestOptions(value) {
    const candidate = value;
    const optionKeys = /* @__PURE__ */ new Set(["headers", "signal", "timeout", "retries"]);
    const keys = Object.keys(candidate);
    if (keys.length === 0) return false;
    if (!keys.every((k) => optionKeys.has(k))) return false;
    if ("headers" in candidate && (typeof candidate.headers !== "object" || candidate.headers === null)) {
      return false;
    }
    if ("timeout" in candidate && typeof candidate.timeout !== "number") return false;
    if ("retries" in candidate && typeof candidate.retries !== "number") return false;
    if ("signal" in candidate && typeof candidate.signal !== "object") return false;
    return true;
  }
  /** Normalize backward-compatible Record<string, string> or ApiRequestOptions parameter. */
  normalizeOptions(headersOrOptions) {
    if (!headersOrOptions) return void 0;
    if (this.isRequestOptions(headersOrOptions)) {
      return headersOrOptions;
    }
    return { headers: headersOrOptions };
  }
  async get(path, headersOrOptions) {
    const opts = this.normalizeOptions(headersOrOptions);
    const res = await this.fetchWithRetry(
      path,
      {
        method: "GET",
        headers: this.buildHeaders(void 0, _optionalChain([opts, 'optionalAccess', _25 => _25.headers])),
        credentials: this.credentials
      },
      opts
    );
    if (!res.ok) return this.handleError(res, path);
    return this.parseResponse(res);
  }
  async post(path, body, options) {
    const hasBody = body !== void 0;
    const res = await this.fetchWithRetry(
      path,
      {
        method: "POST",
        headers: this.buildHeaders(hasBody ? "application/json" : void 0, _optionalChain([options, 'optionalAccess', _26 => _26.headers])),
        credentials: this.credentials,
        body: hasBody ? JSON.stringify(body) : void 0
      },
      options
    );
    if (!res.ok) return this.handleError(res, path);
    return this.parseResponse(res);
  }
  async put(path, body, options) {
    const hasBody = body !== void 0;
    const res = await this.fetchWithRetry(
      path,
      {
        method: "PUT",
        headers: this.buildHeaders(hasBody ? "application/json" : void 0, _optionalChain([options, 'optionalAccess', _27 => _27.headers])),
        credentials: this.credentials,
        body: hasBody ? JSON.stringify(body) : void 0
      },
      options
    );
    if (!res.ok) return this.handleError(res, path);
    return this.parseResponse(res);
  }
  async patch(path, body, options) {
    const hasBody = body !== void 0;
    const res = await this.fetchWithRetry(
      path,
      {
        method: "PATCH",
        headers: this.buildHeaders(hasBody ? "application/json" : void 0, _optionalChain([options, 'optionalAccess', _28 => _28.headers])),
        credentials: this.credentials,
        body: hasBody ? JSON.stringify(body) : void 0
      },
      options
    );
    if (!res.ok) return this.handleError(res, path);
    return this.parseResponse(res);
  }
  async delete(path, body, options) {
    const hasBody = body !== void 0;
    const res = await this.fetchWithRetry(
      path,
      {
        method: "DELETE",
        headers: this.buildHeaders(hasBody ? "application/json" : void 0, _optionalChain([options, 'optionalAccess', _29 => _29.headers])),
        credentials: this.credentials,
        body: hasBody ? JSON.stringify(body) : void 0
      },
      options
    );
    if (!res.ok) return this.handleError(res, path);
    return this.parseResponse(res);
  }
  async upload(path, formData, options) {
    const res = await this.fetchWithRetry(
      path,
      {
        method: "POST",
        headers: this.buildHeaders(void 0, _optionalChain([options, 'optionalAccess', _30 => _30.headers]), true),
        credentials: this.credentials,
        body: formData
      },
      options
    );
    if (!res.ok) return this.handleError(res, path);
    return this.parseResponse(res);
  }
};

// src/client/ui/Skeleton.tsx

var _jsxruntime = require('react/jsx-runtime');
var Skeleton = _react2.default.forwardRef(
  ({ className, ...props }, ref) => {
    const hasAccessibleSemantics = props["aria-label"] !== void 0 || props["aria-labelledby"] !== void 0 || props.role !== void 0;
    return /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
      "div",
      {
        ref,
        "aria-hidden": hasAccessibleSemantics ? void 0 : true,
        className: _chunkV57OBIVJcjs.cn.call(void 0, "bg-muted animate-pulse rounded-lg motion-reduce:animate-none", className),
        ...props
      }
    );
  }
);
Skeleton.displayName = "Skeleton";

// src/client/ui/Modal.tsx

var _reactdom = require('react-dom');
var _lucidereact = require('lucide-react');

function Modal({
  isOpen,
  onClose,
  title,
  ariaLabel,
  closeLabel = "Close",
  children,
  className,
  closeButtonClassName
}) {
  const dialogRef = _react.useRef.call(void 0, null);
  const pointerDownOnBackdropRef = _react.useRef.call(void 0, false);
  const previousFocusRef = _react.useRef.call(void 0, null);
  const titleId = _react.useId.call(void 0, );
  _react.useEffect.call(void 0, () => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const unlockScroll = lockBodyScroll();
    if (!dialog.open && typeof dialog.showModal === "function") {
      dialog.showModal();
    }
    return () => {
      unlockScroll();
      if (dialog.open && typeof dialog.close === "function") {
        dialog.close();
      }
      _optionalChain([previousFocusRef, 'access', _31 => _31.current, 'optionalAccess', _32 => _32.focus, 'call', _33 => _33()]);
    };
  }, [isOpen]);
  const handleCancel = (e) => {
    e.preventDefault();
    onClose();
  };
  const handlePointerDown = (e) => {
    pointerDownOnBackdropRef.current = e.target === dialogRef.current;
  };
  const handleBackdropClick = (e) => {
    const startedOnBackdrop = pointerDownOnBackdropRef.current;
    pointerDownOnBackdropRef.current = false;
    if (startedOnBackdrop && e.target === dialogRef.current) {
      onClose();
    }
  };
  if (!isOpen || typeof document === "undefined") return null;
  return _reactdom.createPortal.call(void 0, 
    /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
      "dialog",
      {
        ref: dialogRef,
        "aria-labelledby": title ? titleId : void 0,
        "aria-label": !title ? _nullishCoalesce(ariaLabel, () => ( closeLabel)) : void 0,
        className: _chunkV57OBIVJcjs.cn.call(void 0, 
          "bg-card text-card-foreground border-border fixed inset-0 z-50 m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-sm rounded-2xl border p-0 shadow-2xl backdrop:bg-black/50 sm:w-full",
          className
        ),
        onCancel: handleCancel,
        onPointerDown: handlePointerDown,
        onClick: handleBackdropClick,
        children: /* @__PURE__ */ _jsxruntime.jsxs.call(void 0, "div", { className: "relative flex max-h-[85vh] flex-col gap-4 p-6", children: [
          title && /* @__PURE__ */ _jsxruntime.jsx.call(void 0, "h2", { id: titleId, className: "pr-8 text-lg font-semibold", children: title }),
          /* @__PURE__ */ _jsxruntime.jsxs.call(void 0, 
            "button",
            {
              type: "button",
              onClick: onClose,
              className: _chunkV57OBIVJcjs.cn.call(void 0, 
                // Enlarge hit target >= 28x28px (WCAG 2.5.8) and keep dark-mode focus ring offset clean
                "focus-visible:ring-ring ring-offset-background absolute top-3 right-3 rounded-md p-1.5 opacity-70 transition-opacity hover:opacity-100 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none",
                closeButtonClassName
              ),
              children: [
                /* @__PURE__ */ _jsxruntime.jsx.call(void 0, _lucidereact.X, { className: "h-4 w-4", "aria-hidden": "true" }),
                /* @__PURE__ */ _jsxruntime.jsx.call(void 0, "span", { className: "sr-only", children: closeLabel })
              ]
            }
          ),
          /* @__PURE__ */ _jsxruntime.jsx.call(void 0, "div", { className: "overflow-y-auto", children })
        ] })
      }
    ),
    document.body
  );
}

// src/client/ui/Pagination.tsx


function buildPageList(currentPage, totalPages, delta = 2) {
  if (!Number.isFinite(totalPages) || totalPages <= 0) return [];
  const total = Math.floor(totalPages);
  const current = Number.isFinite(currentPage) ? Math.floor(currentPage) : 1;
  const safeDelta = Number.isFinite(delta) ? Math.max(0, Math.floor(delta)) : 2;
  if (total === 1) return [1];
  const rangeStart = Math.max(2, current - safeDelta);
  const rangeEnd = Math.min(total - 1, current + safeDelta);
  const pages = [1];
  if (rangeStart > 2) {
    pages.push("...");
  }
  for (let i = rangeStart; i <= rangeEnd; i++) {
    pages.push(i);
  }
  if (rangeEnd < total - 1) {
    pages.push("...");
  }
  pages.push(total);
  return pages;
}
var baseBtn = "focus-visible:ring-ring inline-flex h-9 w-9 items-center justify-center rounded-lg border text-sm transition-all focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50";
function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  className,
  buttonClassName,
  activeButtonClassName,
  ariaLabel,
  prevLabel = "Previous page",
  nextLabel = "Next page"
}) {
  if (!Number.isFinite(totalPages) || totalPages <= 1) return null;
  const pages = buildPageList(currentPage, totalPages);
  return /* @__PURE__ */ _jsxruntime.jsxs.call(void 0, 
    "nav",
    {
      "aria-label": _nullishCoalesce(ariaLabel, () => ( `Pagination, page ${currentPage} of ${totalPages}`)),
      className: _chunkV57OBIVJcjs.cn.call(void 0, "flex items-center justify-center gap-2", className),
      children: [
        /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
          "button",
          {
            type: "button",
            className: _chunkV57OBIVJcjs.cn.call(void 0, 
              baseBtn,
              "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
              buttonClassName
            ),
            disabled: currentPage <= 1,
            onClick: () => {
              onPageChange(Math.max(1, currentPage - 1));
            },
            "aria-label": prevLabel,
            children: /* @__PURE__ */ _jsxruntime.jsx.call(void 0, _lucidereact.ChevronLeft, { className: "h-4 w-4", "aria-hidden": "true" })
          }
        ),
        pages.map(
          (page, i) => page === "..." ? /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
            "span",
            {
              "aria-hidden": "true",
              className: "text-muted-foreground flex h-9 w-9 items-center justify-center",
              children: "..."
            },
            `e-${i}`
          ) : /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
            "button",
            {
              type: "button",
              className: _chunkV57OBIVJcjs.cn.call(void 0, 
                baseBtn,
                page === currentPage ? _chunkV57OBIVJcjs.cn.call(void 0, 
                  "border-primary bg-primary text-primary-foreground scale-105 font-bold shadow-sm",
                  activeButtonClassName
                ) : _chunkV57OBIVJcjs.cn.call(void 0, 
                  "border-border text-muted-foreground hover:border-muted-foreground/30 hover:bg-muted hover:text-foreground",
                  buttonClassName
                )
              ),
              onClick: () => {
                onPageChange(page);
              },
              "aria-current": page === currentPage ? "page" : void 0,
              children: page
            },
            page
          )
        ),
        /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
          "button",
          {
            type: "button",
            className: _chunkV57OBIVJcjs.cn.call(void 0, 
              baseBtn,
              "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
              buttonClassName
            ),
            disabled: currentPage >= totalPages,
            onClick: () => {
              onPageChange(Math.min(totalPages, currentPage + 1));
            },
            "aria-label": nextLabel,
            children: /* @__PURE__ */ _jsxruntime.jsx.call(void 0, _lucidereact.ChevronRight, { className: "h-4 w-4", "aria-hidden": "true" })
          }
        )
      ]
    }
  );
}

// src/client/ui/ToastContainer.tsx


var iconMap = {
  success: _lucidereact.CheckCircle,
  error: _lucidereact.AlertTriangle,
  warning: _lucidereact.AlertTriangle,
  info: _lucidereact.Info
};
var borderMap = {
  success: "border-green-300 dark:border-green-700",
  error: "border-red-300 dark:border-red-700",
  warning: "border-amber-300 dark:border-amber-700",
  info: "border-blue-300 dark:border-blue-700"
};
var iconColorMap = {
  success: "text-green-500",
  error: "text-red-500",
  warning: "text-amber-500",
  info: "text-blue-500"
};
function ToastContainer({
  toasts,
  removeToast,
  closeLabel = "Close",
  className,
  toastClassName
}) {
  const errorToasts = toasts.filter((t) => t.type === "error");
  const politeToasts = toasts.filter((t) => t.type !== "error");
  const renderToast = (toast, role) => {
    const Icon = iconMap[toast.type];
    return /* @__PURE__ */ _jsxruntime.jsxs.call(void 0, 
      "div",
      {
        className: _chunkV57OBIVJcjs.cn.call(void 0, 
          "bg-card text-card-foreground pointer-events-auto flex w-full max-w-sm items-center gap-3 overflow-hidden rounded-lg border p-4 shadow-lg",
          borderMap[toast.type],
          toastClassName
        ),
        role,
        children: [
          /* @__PURE__ */ _jsxruntime.jsx.call(void 0, Icon, { className: _chunkV57OBIVJcjs.cn.call(void 0, "h-5 w-5 shrink-0", iconColorMap[toast.type]), "aria-hidden": "true" }),
          /* @__PURE__ */ _jsxruntime.jsx.call(void 0, "p", { className: "flex-1 text-sm font-medium", children: toast.message }),
          /* @__PURE__ */ _jsxruntime.jsxs.call(void 0, 
            "button",
            {
              type: "button",
              className: "text-muted-foreground hover:text-foreground focus-visible:ring-ring shrink-0 rounded-md p-1.5 focus-visible:ring-2 focus-visible:outline-none",
              onClick: () => {
                removeToast(toast.id);
              },
              children: [
                /* @__PURE__ */ _jsxruntime.jsx.call(void 0, "span", { className: "sr-only", children: closeLabel }),
                /* @__PURE__ */ _jsxruntime.jsx.call(void 0, _lucidereact.X, { className: "h-4 w-4", "aria-hidden": "true" })
              ]
            }
          )
        ]
      },
      toast.id
    );
  };
  return /* @__PURE__ */ _jsxruntime.jsxs.call(void 0, 
    "div",
    {
      className: _chunkV57OBIVJcjs.cn.call(void 0, 
        "pointer-events-none fixed inset-0 z-[200] flex flex-col items-center justify-end gap-2 px-4 py-6 sm:items-end sm:justify-end",
        className
      ),
      children: [
        /* @__PURE__ */ _jsxruntime.jsx.call(void 0, "div", { "aria-live": "polite", "aria-atomic": "false", className: "contents", children: politeToasts.map((toast) => renderToast(toast, "status")) }),
        /* @__PURE__ */ _jsxruntime.jsx.call(void 0, "div", { "aria-live": "assertive", "aria-atomic": "false", className: "contents", children: errorToasts.map((toast) => renderToast(toast, "alert")) })
      ]
    }
  );
}

// src/client/ui/ConfirmModal.tsx




// src/client/ui/Button.tsx

var _reactslot = require('@radix-ui/react-slot');

var Button = _react2.default.forwardRef(
  ({ className, variant = "default", size = "default", asChild = false, ...props }, ref) => {
    const v = variant === "primary" ? "default" : variant === "danger" ? "destructive" : variant;
    const s = size === "md" ? "default" : size;
    const Comp = asChild ? _reactslot.Slot : "button";
    return /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
      Comp,
      {
        ref,
        className: _chunkV57OBIVJcjs.cn.call(void 0, 
          "focus-visible:ring-primary ring-offset-background inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50",
          {
            "bg-primary text-primary-foreground hover:bg-primary/90": v === "default",
            "bg-secondary text-secondary-foreground hover:bg-secondary/80": v === "secondary",
            "border-input bg-background hover:bg-accent hover:text-accent-foreground border": v === "outline",
            "hover:bg-accent hover:text-accent-foreground": v === "ghost",
            "bg-destructive text-destructive-foreground hover:bg-destructive/90": v === "destructive",
            "text-primary underline-offset-4 hover:underline": v === "link",
            "h-7 rounded-md px-2 text-xs": s === "xs",
            "h-9 rounded-md px-3": s === "sm",
            "h-10 px-4 py-2": s === "default",
            "h-11 rounded-md px-8": s === "lg",
            "h-10 w-10": s === "icon"
          },
          className
        ),
        ...props
      }
    );
  }
);
Button.displayName = "Button";

// src/client/ui/ConfirmModal.tsx

var FOCUSABLE_SELECTOR = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  showCancel = true,
  onConfirm,
  onCancel,
  variant = "danger",
  className
}) {
  const titleId = _react.useId.call(void 0, );
  const descriptionId = _react.useId.call(void 0, );
  const panelRef = _react.useRef.call(void 0, null);
  const previousFocusRef = _react.useRef.call(void 0, null);
  const onCancelRef = _react.useRef.call(void 0, onCancel);
  _react.useEffect.call(void 0, () => {
    onCancelRef.current = onCancel;
  }, [onCancel]);
  _react.useEffect.call(void 0, () => {
    if (!isOpen || typeof document === "undefined") return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const unlockScroll = lockBodyScroll();
    const initialFocusable = _optionalChain([panelRef, 'access', _34 => _34.current, 'optionalAccess', _35 => _35.querySelector, 'call', _36 => _36(FOCUSABLE_SELECTOR)]);
    _optionalChain([initialFocusable, 'optionalAccess', _37 => _37.focus, 'call', _38 => _38()]);
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCancelRef.current();
        return;
      }
      if (e.key === "Tab" && panelRef.current) {
        const focusables = Array.from(
          panelRef.current.querySelectorAll(FOCUSABLE_SELECTOR)
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        const insidePanel = active ? panelRef.current.contains(active) : false;
        if (!active || !insidePanel || !focusables.includes(active)) {
          e.preventDefault();
          _optionalChain([(e.shiftKey ? last : first), 'optionalAccess', _39 => _39.focus, 'call', _40 => _40()]);
          return;
        }
        if (e.shiftKey && active === first) {
          e.preventDefault();
          _optionalChain([last, 'optionalAccess', _41 => _41.focus, 'call', _42 => _42()]);
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          _optionalChain([first, 'optionalAccess', _43 => _43.focus, 'call', _44 => _44()]);
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      unlockScroll();
      _optionalChain([previousFocusRef, 'access', _45 => _45.current, 'optionalAccess', _46 => _46.focus, 'call', _47 => _47()]);
    };
  }, [isOpen]);
  if (!isOpen) return null;
  const variantStyles = {
    danger: "text-destructive bg-destructive/10",
    warning: "text-amber-600 dark:text-amber-400 bg-amber-500/10",
    info: "text-blue-600 dark:text-blue-400 bg-blue-500/10"
  };
  const buttonVariants = {
    danger: "destructive",
    warning: "default",
    info: "default"
  };
  const VariantIcon = variant === "info" ? _lucidereact.Info : _lucidereact.AlertTriangle;
  const content = /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
    "div",
    {
      "data-testid": "confirm-modal-backdrop",
      className: "bg-background/80 fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm",
      onClick: onCancel,
      children: /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
        "div",
        {
          ref: panelRef,
          role: "dialog",
          "aria-modal": "true",
          "aria-labelledby": titleId,
          "aria-describedby": descriptionId,
          className: _chunkV57OBIVJcjs.cn.call(void 0, 
            "bg-card text-card-foreground border-border w-full max-w-sm overflow-hidden rounded-xl border shadow-lg",
            className
          ),
          onClick: (e) => {
            e.stopPropagation();
          },
          children: /* @__PURE__ */ _jsxruntime.jsxs.call(void 0, "div", { className: "p-6", children: [
            /* @__PURE__ */ _jsxruntime.jsxs.call(void 0, "div", { className: "mb-4 flex items-center gap-3", children: [
              /* @__PURE__ */ _jsxruntime.jsx.call(void 0, "div", { className: _chunkV57OBIVJcjs.cn.call(void 0, "rounded-full p-2", variantStyles[variant]), children: /* @__PURE__ */ _jsxruntime.jsx.call(void 0, VariantIcon, { className: "h-5 w-5", "aria-hidden": "true" }) }),
              /* @__PURE__ */ _jsxruntime.jsx.call(void 0, "h3", { id: titleId, className: "text-lg font-semibold tracking-tight", children: title })
            ] }),
            /* @__PURE__ */ _jsxruntime.jsx.call(void 0, "div", { id: descriptionId, className: "text-muted-foreground mb-6 text-sm leading-relaxed", children: message }),
            /* @__PURE__ */ _jsxruntime.jsxs.call(void 0, "div", { className: "flex justify-end gap-3", children: [
              showCancel && /* @__PURE__ */ _jsxruntime.jsx.call(void 0, Button, { type: "button", variant: "outline", onClick: onCancel, children: cancelLabel }),
              /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
                Button,
                {
                  type: "button",
                  variant: buttonVariants[variant],
                  className: showCancel ? "" : "w-full",
                  onClick: onConfirm,
                  children: confirmLabel
                }
              )
            ] })
          ] })
        }
      )
    }
  );
  if (typeof document !== "undefined") {
    return _reactdom.createPortal.call(void 0, content, document.body);
  }
  return content;
}

// src/client/ui/LinkifiedText.tsx


function LinkifiedText({
  text,
  linkClassName
}) {
  if (!text) return null;
  const segments = _chunkV57OBIVJcjs.parseLinkSegments.call(void 0, text);
  return /* @__PURE__ */ _jsxruntime.jsx.call(void 0, _jsxruntime.Fragment, { children: segments.map(
    (seg, i) => seg.isUrl ? /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
      "a",
      {
        href: seg.text,
        target: "_blank",
        rel: "noopener noreferrer",
        className: _chunkV57OBIVJcjs.cn.call(void 0, 
          "font-medium break-words text-blue-600 hover:underline dark:text-blue-400",
          linkClassName
        ),
        onClick: (e) => {
          e.stopPropagation();
        },
        children: seg.text
      },
      i
    ) : /* @__PURE__ */ _jsxruntime.jsx.call(void 0, _react2.default.Fragment, { children: seg.text }, i)
  ) });
}

// src/client/ui/Checkbox.tsx



var Checkbox = _react2.default.forwardRef(
  ({ className, ...props }, ref) => {
    return (
      // Use shrink-wrapped inline-flex span so the centered Check icon aligns to the 16x16 input
      /* @__PURE__ */ _jsxruntime.jsxs.call(void 0, "span", { className: "relative inline-flex shrink-0 items-center justify-center", children: [
        /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
          "input",
          {
            type: "checkbox",
            className: _chunkV57OBIVJcjs.cn.call(void 0, 
              "peer border-input focus-visible:ring-primary checked:bg-primary checked:border-primary h-4 w-4 shrink-0 appearance-none rounded border bg-transparent shadow-sm focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
              className
            ),
            ref,
            ...props
          }
        ),
        /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
          _lucidereact.Check,
          {
            "aria-hidden": "true",
            className: "text-primary-foreground pointer-events-none absolute top-1/2 left-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 opacity-0 peer-checked:opacity-100"
          }
        )
      ] })
    );
  }
);
Checkbox.displayName = "Checkbox";

// src/client/ui/Select.tsx



var Select = _react2.default.forwardRef(
  ({ className, wrapperClassName, children, multiple, ...props }, ref) => {
    return /* @__PURE__ */ _jsxruntime.jsxs.call(void 0, "div", { className: _chunkV57OBIVJcjs.cn.call(void 0, "relative inline-block w-full", wrapperClassName), children: [
      /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
        "select",
        {
          multiple,
          className: _chunkV57OBIVJcjs.cn.call(void 0, 
            // Reserve pr-9 on single selects so long option labels never overlap the chevron icon
            "border-input bg-background text-foreground focus-visible:ring-primary flex h-10 w-full appearance-none rounded-md border py-2 pl-3 text-sm focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
            multiple ? "h-auto pr-3" : "pr-9",
            className
          ),
          ref,
          ...props,
          children
        }
      ),
      !multiple && /* Vertically center chevron dynamically so custom select heights remain aligned */
      /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
        _lucidereact.ChevronDown,
        {
          "aria-hidden": "true",
          className: "text-muted-foreground pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 opacity-70"
        }
      )
    ] });
  }
);
Select.displayName = "Select";

// src/client/ui/ToggleSwitch.tsx


var ToggleSwitch = _react2.default.forwardRef(
  ({ checked, onToggle, label, size = "md", className, ...props }, ref) => {
    const isMd = size === "md";
    return /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
      "button",
      {
        ref,
        type: "button",
        role: "switch",
        "aria-checked": checked,
        "aria-label": label,
        onClick: onToggle,
        className: _chunkV57OBIVJcjs.cn.call(void 0, 
          "focus-visible:ring-primary ring-offset-background relative inline-flex shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
          checked ? "bg-primary" : "bg-gray-200 dark:bg-gray-700",
          isMd ? "h-6 w-11" : "h-5 w-9",
          className
        ),
        ...props,
        children: /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
          "span",
          {
            "aria-hidden": "true",
            className: _chunkV57OBIVJcjs.cn.call(void 0, 
              "pointer-events-none absolute top-0.5 left-0 block rounded-full bg-white shadow-sm transition-transform",
              isMd ? _chunkV57OBIVJcjs.cn.call(void 0, "h-5 w-5", checked ? "translate-x-5" : "translate-x-0.5") : _chunkV57OBIVJcjs.cn.call(void 0, "h-4 w-4", checked ? "translate-x-4" : "translate-x-0.5")
            )
          }
        )
      }
    );
  }
);
ToggleSwitch.displayName = "ToggleSwitch";

// src/client/ui/LazyImage.tsx


function LazyImage({
  src,
  alt,
  className,
  fallback,
  objectFit = "cover",
  priority = false,
  rootMargin = "200px",
  srcSet,
  sizes,
  style,
  onLoad,
  onError,
  ...props
}) {
  const srcKey = `${_nullishCoalesce(src, () => ( ""))}|${_nullishCoalesce(srcSet, () => ( ""))}`;
  const [loadedKey, setLoadedKey] = _react.useState.call(void 0, null);
  const [errorKey, setErrorKey] = _react.useState.call(void 0, null);
  const [observedInView, setObservedInView] = _react.useState.call(void 0, priority);
  const containerRef = _react.useRef.call(void 0, null);
  const isInView = priority || observedInView || typeof window !== "undefined" && typeof IntersectionObserver === "undefined";
  const isLoaded = loadedKey === srcKey;
  const hasError = errorKey === srcKey;
  const isVisible = priority || isLoaded || hasError;
  const handleImgRef = _react.useCallback.call(void 0, 
    (img) => {
      if (_optionalChain([img, 'optionalAccess', _48 => _48.complete]) && img.naturalWidth > 0) {
        setLoadedKey(srcKey);
      }
    },
    [srcKey]
  );
  _react.useEffect.call(void 0, () => {
    if (isInView) return;
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (_optionalChain([entry, 'optionalAccess', _49 => _49.isIntersecting])) {
          setObservedInView(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [isInView, rootMargin]);
  if (hasError && fallback) return /* @__PURE__ */ _jsxruntime.jsx.call(void 0, _jsxruntime.Fragment, { children: fallback });
  const priorityProps = priority ? { fetchPriority: "high" } : {};
  return /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
    "div",
    {
      ref: containerRef,
      className: _chunkV57OBIVJcjs.cn.call(void 0, "bg-muted relative overflow-hidden", className),
      style,
      children: isInView && /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
        "img",
        {
          ref: handleImgRef,
          src,
          srcSet,
          sizes,
          alt,
          ...priorityProps,
          loading: priority ? "eager" : "lazy",
          decoding: "async",
          className: _chunkV57OBIVJcjs.cn.call(void 0, 
            "block w-full",
            !priority && "transition-opacity duration-500 motion-reduce:transition-none",
            _optionalChain([style, 'optionalAccess', _50 => _50.aspectRatio]) ? "h-full" : "h-auto",
            objectFit === "contain" ? "object-contain" : objectFit === "contain-mobile" ? "object-contain md:object-cover" : "object-cover",
            isVisible ? "opacity-100" : "opacity-0"
          ),
          ...props,
          onLoad: (e) => {
            setLoadedKey(srcKey);
            _optionalChain([onLoad, 'optionalCall', _51 => _51(e)]);
          },
          onError: (e) => {
            setErrorKey(srcKey);
            _optionalChain([onError, 'optionalCall', _52 => _52(e)]);
          }
        }
      )
    }
  );
}

// src/client/ui/ErrorBoundary.tsx


function areResetKeysDifferent(prev, next) {
  if (prev === next) return false;
  if (!prev || !next) return true;
  if (prev.length !== next.length) return true;
  for (let i = 0; i < prev.length; i++) {
    if (!Object.is(prev[i], next[i])) return true;
  }
  return false;
}
var ErrorBoundary = (_class = class extends _react.Component {constructor(...args) { super(...args); _class.prototype.__init.call(this);_class.prototype.__init2.call(this); }
  __init() {this.state = { hasError: false, error: null }}
  static getDerivedStateFromError(error) {
    const message = typeof error === "string" && error ? error : typeof error === "number" || typeof error === "boolean" ? String(error) : "Unknown error";
    const normalized = error instanceof Error ? error : new Error(message);
    return { hasError: true, error: normalized };
  }
  componentDidCatch(error, info) {
    _optionalChain([this, 'access', _56 => _56.props, 'access', _57 => _57.onError, 'optionalCall', _58 => _58(error, info)]);
  }
  componentDidUpdate(prevProps) {
    if (this.state.hasError && areResetKeysDifferent(prevProps.resetKeys, this.props.resetKeys)) {
      this.handleReset();
    }
  }
  __init2() {this.handleReset = () => {
    _optionalChain([this, 'access', _59 => _59.props, 'access', _60 => _60.onReset, 'optionalCall', _61 => _61()]);
    this.setState({ hasError: false, error: null });
  }}
  render() {
    if (this.state.hasError) {
      const error = _nullishCoalesce(this.state.error, () => ( new Error("Unknown error")));
      if (typeof this.props.fallback === "function") {
        return this.props.fallback(error, this.handleReset);
      }
      if (this.props.fallback !== void 0) {
        return this.props.fallback;
      }
      return /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
        "div",
        {
          role: "alert",
          className: "bg-background text-foreground flex min-h-[240px] flex-col items-center justify-center p-6 text-center",
          children: /* @__PURE__ */ _jsxruntime.jsxs.call(void 0, "div", { className: "bg-card text-card-foreground border-border w-full max-w-md rounded-xl border p-6 shadow-sm", children: [
            /* @__PURE__ */ _jsxruntime.jsx.call(void 0, "h2", { className: "mb-2 text-lg font-semibold", children: _nullishCoalesce(this.props.title, () => ( "Something went wrong")) }),
            /* @__PURE__ */ _jsxruntime.jsx.call(void 0, "p", { className: "text-muted-foreground mb-4 text-sm", children: _nullishCoalesce(this.props.description, () => ( "An unexpected error occurred while rendering this page.")) }),
            /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
              "button",
              {
                type: "button",
                onClick: this.handleReset,
                className: "bg-primary text-primary-foreground focus-visible:ring-ring inline-flex h-9 items-center justify-center rounded-md px-4 text-sm font-medium transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:outline-none",
                children: _nullishCoalesce(this.props.retryLabel, () => ( "Try again"))
              }
            )
          ] })
        }
      );
    }
    return this.props.children;
  }
}, _class);

// src/client/ui/Card.tsx


var Card = _react2.default.forwardRef(
  ({ className, ...props }, ref) => /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
    "div",
    {
      ref,
      className: _chunkV57OBIVJcjs.cn.call(void 0, 
        "bg-card text-card-foreground border-border rounded-xl border shadow-sm",
        className
      ),
      ...props
    }
  )
);
Card.displayName = "Card";
var CardHeader = _react2.default.forwardRef(
  ({ className, ...props }, ref) => /* @__PURE__ */ _jsxruntime.jsx.call(void 0, "div", { ref, className: _chunkV57OBIVJcjs.cn.call(void 0, "flex flex-col space-y-1.5 p-6", className), ...props })
);
CardHeader.displayName = "CardHeader";
var CardTitle = _react2.default.forwardRef(({ className, ...props }, ref) => /* @__PURE__ */ _jsxruntime.jsx.call(void 0, "h3", { ref, className: _chunkV57OBIVJcjs.cn.call(void 0, "leading-none font-semibold tracking-tight", className), ...props }));
CardTitle.displayName = "CardTitle";
var CardContent = _react2.default.forwardRef(
  ({ className, ...props }, ref) => /* @__PURE__ */ _jsxruntime.jsx.call(void 0, "div", { ref, className: _chunkV57OBIVJcjs.cn.call(void 0, "p-6 pt-0", className), ...props })
);
CardContent.displayName = "CardContent";
var CardFooter = _react2.default.forwardRef(
  ({ className, ...props }, ref) => /* @__PURE__ */ _jsxruntime.jsx.call(void 0, "div", { ref, className: _chunkV57OBIVJcjs.cn.call(void 0, "flex items-center p-6 pt-0", className), ...props })
);
CardFooter.displayName = "CardFooter";

// src/client/ui/Input.tsx


var Input = _react2.default.forwardRef(
  ({ className, type = "text", ...props }, ref) => {
    return /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
      "input",
      {
        type,
        className: _chunkV57OBIVJcjs.cn.call(void 0, 
          "border-input placeholder:text-muted-foreground focus-visible:ring-primary ring-offset-background flex h-10 w-full rounded-md border bg-transparent px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
          className
        ),
        ref,
        ...props
      }
    );
  }
);
Input.displayName = "Input";

// src/client/ui/Textarea.tsx


var Textarea = _react2.default.forwardRef(
  ({ className, ...props }, ref) => {
    return /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
      "textarea",
      {
        className: _chunkV57OBIVJcjs.cn.call(void 0, 
          "border-input placeholder:text-muted-foreground focus-visible:ring-primary ring-offset-background flex min-h-[80px] w-full rounded-md border bg-transparent px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
          className
        ),
        ref,
        ...props
      }
    );
  }
);
Textarea.displayName = "Textarea";

// src/client/ui/Badge.tsx


var Badge = _react2.default.forwardRef(
  ({ className, variant = "default", ...props }, ref) => {
    return /* @__PURE__ */ _jsxruntime.jsx.call(void 0, 
      "span",
      {
        ref,
        className: _chunkV57OBIVJcjs.cn.call(void 0, 
          "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
          {
            "bg-primary text-primary-foreground border-transparent": variant === "default",
            "bg-secondary text-secondary-foreground border-transparent": variant === "secondary",
            // Explicit border-border prevents currentColor border mismatch in Tailwind v4
            "border-border text-foreground": variant === "outline",
            "bg-destructive text-destructive-foreground border-transparent": variant === "destructive"
          },
          className
        ),
        ...props
      }
    );
  }
);
Badge.displayName = "Badge";



























exports.ApiClient = ApiClient; exports.Badge = Badge; exports.Button = Button; exports.Card = Card; exports.CardContent = CardContent; exports.CardFooter = CardFooter; exports.CardHeader = CardHeader; exports.CardTitle = CardTitle; exports.Checkbox = Checkbox; exports.ConfirmModal = ConfirmModal; exports.ErrorBoundary = ErrorBoundary; exports.Input = Input; exports.LazyImage = LazyImage; exports.LinkifiedText = LinkifiedText; exports.Modal = Modal; exports.Pagination = Pagination; exports.Select = Select; exports.Skeleton = Skeleton; exports.Textarea = Textarea; exports.ToastContainer = ToastContainer; exports.ToggleSwitch = ToggleSwitch; exports.buildPageList = buildPageList; exports.createConfirmStore = createConfirmStore; exports.createToastStore = createToastStore; exports.lockBodyScroll = lockBodyScroll; exports.useClickOutside = useClickOutside;
//# sourceMappingURL=index.cjs.map