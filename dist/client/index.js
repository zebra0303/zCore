"use client";
import {
  ApiError,
  cn,
  extractResponseError,
  isAbortError,
  parseLinkSegments
} from "../chunk-DQWTV7AZ.js";

// src/client/stores/createToastStore.ts
import { create } from "zustand";
function createToastStore(options = {}) {
  const { duration = 3e3 } = options;
  const maxToasts = Math.max(1, Math.floor(options.maxToasts ?? 10));
  const timers = /* @__PURE__ */ new Map();
  let counter = 0;
  return create((set) => ({
    toasts: [],
    showToast: (message, type = "info", durationOverride) => {
      const id = `toast-${++counter}-${Date.now().toString(36)}`;
      const effectiveDuration = durationOverride ?? duration;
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
import { create as create2 } from "zustand";
function createConfirmStore() {
  return create2((set, get) => ({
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
import { useEffect, useRef } from "react";
function useClickOutside(ref, handler, enabled = true) {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);
  useEffect(() => {
    if (!enabled) return;
    const handleClickOutside = (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const el = ref.current;
      if (!el) return;
      const path = typeof e.composedPath === "function" ? e.composedPath() : null;
      if (path?.includes(el)) return;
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
      document.body.style.overflow = savedOverflow ?? "";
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
    if (signal?.aborted) {
      reject(
        signal.reason instanceof Error ? signal.reason : new DOMException("Aborted", "AbortError")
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
        signal?.reason instanceof Error ? signal.reason : new DOMException("Aborted", "AbortError")
      );
    };
    signal?.addEventListener("abort", onAbort, { once: true });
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
  baseUrl;
  getAuthHeaders;
  onUnauthorized;
  credentials;
  retries;
  retryDelay;
  maxRetryDelay;
  constructor(options = {}) {
    this.baseUrl = options.baseUrl ?? "/api";
    this.getAuthHeaders = options.getAuthHeaders ?? (() => ({}));
    this.onUnauthorized = options.onUnauthorized ?? (() => {
    });
    this.credentials = options.credentials ?? "include";
    this.retries = Math.max(0, options.retries ?? 0);
    this.retryDelay = Math.max(0, options.retryDelay ?? 1e3);
    this.maxRetryDelay = Math.max(1e3, options.maxRetryDelay ?? 3e4);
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
    const contentLength = typeof res.headers?.get === "function" ? res.headers.get("content-length") : null;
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
        throw new ApiError("Invalid JSON response from server", res.status, void 0, {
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
      } catch {
      }
    }
    const fallback = `HTTP ${res.status}${res.statusText ? ` ${res.statusText}` : ""}`;
    const { message, details } = await extractResponseError(res, fallback);
    throw new ApiError(message, res.status, details);
  }
  /** Compose an AbortSignal from optional caller signal and timeout (with Safari <17.4 fallback). */
  createSignal(options) {
    const callerSignal = options?.signal;
    const timeout = options?.timeout !== void 0 && options.timeout > 0 ? options.timeout : null;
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
      }
    };
  }
  /** Internal fetch wrapper with safe retry logic (idempotent methods only by default). */
  async fetchWithRetry(path, init, requestOptions) {
    const url = joinUrl(this.baseUrl, path);
    const method = (init.method ?? "GET").toUpperCase();
    const maxRetries = Math.max(
      0,
      requestOptions?.retries ?? (IDEMPOTENT_METHODS.has(method) ? this.retries : 0)
    );
    const { signal, cleanup } = this.createSignal(requestOptions);
    try {
      let lastError;
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
          const res = await fetch(url, { ...init, signal });
          if (!res.ok && (res.status >= 500 || res.status === 429) && attempt < maxRetries) {
            const retryAfterHeader = typeof res.headers?.get === "function" ? res.headers.get("retry-after") : null;
            const retryAfter = parseRetryAfterMs(retryAfterHeader, this.maxRetryDelay);
            await res.body?.cancel().catch(() => void 0);
            const backoff = Math.min(this.retryDelay * Math.pow(2, attempt), this.maxRetryDelay);
            const jitter = Math.floor(Math.random() * Math.min(250, backoff * 0.25));
            await abortableSleep(retryAfter ?? backoff + jitter, signal);
            continue;
          }
          return res;
        } catch (error) {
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
        headers: this.buildHeaders(void 0, opts?.headers),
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
        headers: this.buildHeaders(hasBody ? "application/json" : void 0, options?.headers),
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
        headers: this.buildHeaders(hasBody ? "application/json" : void 0, options?.headers),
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
        headers: this.buildHeaders(hasBody ? "application/json" : void 0, options?.headers),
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
        headers: this.buildHeaders(hasBody ? "application/json" : void 0, options?.headers),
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
        headers: this.buildHeaders(void 0, options?.headers, true),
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
import React from "react";
import { jsx } from "react/jsx-runtime";
var Skeleton = React.forwardRef(
  ({ className, ...props }, ref) => {
    const hasAccessibleSemantics = props["aria-label"] !== void 0 || props["aria-labelledby"] !== void 0 || props.role !== void 0;
    return /* @__PURE__ */ jsx(
      "div",
      {
        ref,
        "aria-hidden": hasAccessibleSemantics ? void 0 : true,
        className: cn("bg-muted animate-pulse rounded-lg motion-reduce:animate-none", className),
        ...props
      }
    );
  }
);
Skeleton.displayName = "Skeleton";

// src/client/ui/Modal.tsx
import { useEffect as useEffect2, useId, useRef as useRef2 } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { jsx as jsx2, jsxs } from "react/jsx-runtime";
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
  const dialogRef = useRef2(null);
  const pointerDownOnBackdropRef = useRef2(false);
  const previousFocusRef = useRef2(null);
  const titleId = useId();
  useEffect2(() => {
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
      previousFocusRef.current?.focus();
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
  return createPortal(
    /* @__PURE__ */ jsx2(
      "dialog",
      {
        ref: dialogRef,
        "aria-labelledby": title ? titleId : void 0,
        "aria-label": !title ? ariaLabel ?? closeLabel : void 0,
        className: cn(
          "bg-card text-card-foreground border-border fixed inset-0 z-50 m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-sm rounded-2xl border p-0 shadow-2xl backdrop:bg-black/50 sm:w-full",
          className
        ),
        onCancel: handleCancel,
        onPointerDown: handlePointerDown,
        onClick: handleBackdropClick,
        children: /* @__PURE__ */ jsxs("div", { className: "relative flex max-h-[85vh] flex-col gap-4 p-6", children: [
          title && /* @__PURE__ */ jsx2("h2", { id: titleId, className: "pr-8 text-lg font-semibold", children: title }),
          /* @__PURE__ */ jsxs(
            "button",
            {
              type: "button",
              onClick: onClose,
              className: cn(
                // Enlarge hit target >= 28x28px (WCAG 2.5.8) and keep dark-mode focus ring offset clean
                "focus-visible:ring-ring ring-offset-background absolute top-3 right-3 rounded-md p-1.5 opacity-70 transition-opacity hover:opacity-100 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none",
                closeButtonClassName
              ),
              children: [
                /* @__PURE__ */ jsx2(X, { className: "h-4 w-4", "aria-hidden": "true" }),
                /* @__PURE__ */ jsx2("span", { className: "sr-only", children: closeLabel })
              ]
            }
          ),
          /* @__PURE__ */ jsx2("div", { className: "overflow-y-auto", children })
        ] })
      }
    ),
    document.body
  );
}

// src/client/ui/Pagination.tsx
import { ChevronLeft, ChevronRight } from "lucide-react";
import { jsx as jsx3, jsxs as jsxs2 } from "react/jsx-runtime";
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
  return /* @__PURE__ */ jsxs2(
    "nav",
    {
      "aria-label": ariaLabel ?? `Pagination, page ${currentPage} of ${totalPages}`,
      className: cn("flex items-center justify-center gap-2", className),
      children: [
        /* @__PURE__ */ jsx3(
          "button",
          {
            type: "button",
            className: cn(
              baseBtn,
              "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
              buttonClassName
            ),
            disabled: currentPage <= 1,
            onClick: () => {
              onPageChange(Math.max(1, currentPage - 1));
            },
            "aria-label": prevLabel,
            children: /* @__PURE__ */ jsx3(ChevronLeft, { className: "h-4 w-4", "aria-hidden": "true" })
          }
        ),
        pages.map(
          (page, i) => page === "..." ? /* @__PURE__ */ jsx3(
            "span",
            {
              "aria-hidden": "true",
              className: "text-muted-foreground flex h-9 w-9 items-center justify-center",
              children: "..."
            },
            `e-${i}`
          ) : /* @__PURE__ */ jsx3(
            "button",
            {
              type: "button",
              className: cn(
                baseBtn,
                page === currentPage ? cn(
                  "border-primary bg-primary text-primary-foreground scale-105 font-bold shadow-sm",
                  activeButtonClassName
                ) : cn(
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
        /* @__PURE__ */ jsx3(
          "button",
          {
            type: "button",
            className: cn(
              baseBtn,
              "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
              buttonClassName
            ),
            disabled: currentPage >= totalPages,
            onClick: () => {
              onPageChange(Math.min(totalPages, currentPage + 1));
            },
            "aria-label": nextLabel,
            children: /* @__PURE__ */ jsx3(ChevronRight, { className: "h-4 w-4", "aria-hidden": "true" })
          }
        )
      ]
    }
  );
}

// src/client/ui/ToastContainer.tsx
import { CheckCircle, AlertTriangle, Info, X as X2 } from "lucide-react";
import { jsx as jsx4, jsxs as jsxs3 } from "react/jsx-runtime";
var iconMap = {
  success: CheckCircle,
  error: AlertTriangle,
  warning: AlertTriangle,
  info: Info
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
    return /* @__PURE__ */ jsxs3(
      "div",
      {
        className: cn(
          "bg-card text-card-foreground pointer-events-auto flex w-full max-w-sm items-center gap-3 overflow-hidden rounded-lg border p-4 shadow-lg",
          borderMap[toast.type],
          toastClassName
        ),
        role,
        children: [
          /* @__PURE__ */ jsx4(Icon, { className: cn("h-5 w-5 shrink-0", iconColorMap[toast.type]), "aria-hidden": "true" }),
          /* @__PURE__ */ jsx4("p", { className: "flex-1 text-sm font-medium", children: toast.message }),
          /* @__PURE__ */ jsxs3(
            "button",
            {
              type: "button",
              className: "text-muted-foreground hover:text-foreground focus-visible:ring-ring shrink-0 rounded-md p-1.5 focus-visible:ring-2 focus-visible:outline-none",
              onClick: () => {
                removeToast(toast.id);
              },
              children: [
                /* @__PURE__ */ jsx4("span", { className: "sr-only", children: closeLabel }),
                /* @__PURE__ */ jsx4(X2, { className: "h-4 w-4", "aria-hidden": "true" })
              ]
            }
          )
        ]
      },
      toast.id
    );
  };
  return /* @__PURE__ */ jsxs3(
    "div",
    {
      className: cn(
        "pointer-events-none fixed inset-0 z-[200] flex flex-col items-center justify-end gap-2 px-4 py-6 sm:items-end sm:justify-end",
        className
      ),
      children: [
        /* @__PURE__ */ jsx4("div", { "aria-live": "polite", "aria-atomic": "false", className: "contents", children: politeToasts.map((toast) => renderToast(toast, "status")) }),
        /* @__PURE__ */ jsx4("div", { "aria-live": "assertive", "aria-atomic": "false", className: "contents", children: errorToasts.map((toast) => renderToast(toast, "alert")) })
      ]
    }
  );
}

// src/client/ui/ConfirmModal.tsx
import { useEffect as useEffect3, useId as useId2, useRef as useRef3 } from "react";
import { createPortal as createPortal2 } from "react-dom";
import { AlertTriangle as AlertTriangle2, Info as Info2 } from "lucide-react";

// src/client/ui/Button.tsx
import React3 from "react";
import { Slot } from "@radix-ui/react-slot";
import { jsx as jsx5 } from "react/jsx-runtime";
var Button = React3.forwardRef(
  ({ className, variant = "default", size = "default", asChild = false, ...props }, ref) => {
    const v = variant === "primary" ? "default" : variant === "danger" ? "destructive" : variant;
    const s = size === "md" ? "default" : size;
    const Comp = asChild ? Slot : "button";
    return /* @__PURE__ */ jsx5(
      Comp,
      {
        ref,
        className: cn(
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
import { jsx as jsx6, jsxs as jsxs4 } from "react/jsx-runtime";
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
  const titleId = useId2();
  const descriptionId = useId2();
  const panelRef = useRef3(null);
  const previousFocusRef = useRef3(null);
  const onCancelRef = useRef3(onCancel);
  useEffect3(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);
  useEffect3(() => {
    if (!isOpen || typeof document === "undefined") return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const unlockScroll = lockBodyScroll();
    const initialFocusable = panelRef.current?.querySelector(FOCUSABLE_SELECTOR);
    initialFocusable?.focus();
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
          (e.shiftKey ? last : first)?.focus();
          return;
        }
        if (e.shiftKey && active === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      unlockScroll();
      previousFocusRef.current?.focus();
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
  const VariantIcon = variant === "info" ? Info2 : AlertTriangle2;
  const content = /* @__PURE__ */ jsx6(
    "div",
    {
      "data-testid": "confirm-modal-backdrop",
      className: "bg-background/80 fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm",
      onClick: onCancel,
      children: /* @__PURE__ */ jsx6(
        "div",
        {
          ref: panelRef,
          role: "dialog",
          "aria-modal": "true",
          "aria-labelledby": titleId,
          "aria-describedby": descriptionId,
          className: cn(
            "bg-card text-card-foreground border-border w-full max-w-sm overflow-hidden rounded-xl border shadow-lg",
            className
          ),
          onClick: (e) => {
            e.stopPropagation();
          },
          children: /* @__PURE__ */ jsxs4("div", { className: "p-6", children: [
            /* @__PURE__ */ jsxs4("div", { className: "mb-4 flex items-center gap-3", children: [
              /* @__PURE__ */ jsx6("div", { className: cn("rounded-full p-2", variantStyles[variant]), children: /* @__PURE__ */ jsx6(VariantIcon, { className: "h-5 w-5", "aria-hidden": "true" }) }),
              /* @__PURE__ */ jsx6("h3", { id: titleId, className: "text-lg font-semibold tracking-tight", children: title })
            ] }),
            /* @__PURE__ */ jsx6("div", { id: descriptionId, className: "text-muted-foreground mb-6 text-sm leading-relaxed", children: message }),
            /* @__PURE__ */ jsxs4("div", { className: "flex justify-end gap-3", children: [
              showCancel && /* @__PURE__ */ jsx6(Button, { type: "button", variant: "outline", onClick: onCancel, children: cancelLabel }),
              /* @__PURE__ */ jsx6(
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
    return createPortal2(content, document.body);
  }
  return content;
}

// src/client/ui/LinkifiedText.tsx
import React5 from "react";
import { Fragment, jsx as jsx7 } from "react/jsx-runtime";
function LinkifiedText({
  text,
  linkClassName
}) {
  if (!text) return null;
  const segments = parseLinkSegments(text);
  return /* @__PURE__ */ jsx7(Fragment, { children: segments.map(
    (seg, i) => seg.isUrl ? /* @__PURE__ */ jsx7(
      "a",
      {
        href: seg.text,
        target: "_blank",
        rel: "noopener noreferrer",
        className: cn(
          "font-medium break-words text-blue-600 hover:underline dark:text-blue-400",
          linkClassName
        ),
        onClick: (e) => {
          e.stopPropagation();
        },
        children: seg.text
      },
      i
    ) : /* @__PURE__ */ jsx7(React5.Fragment, { children: seg.text }, i)
  ) });
}

// src/client/ui/Checkbox.tsx
import React6 from "react";
import { Check } from "lucide-react";
import { jsx as jsx8, jsxs as jsxs5 } from "react/jsx-runtime";
var Checkbox = React6.forwardRef(
  ({ className, ...props }, ref) => {
    return (
      // Use shrink-wrapped inline-flex span so the centered Check icon aligns to the 16x16 input
      /* @__PURE__ */ jsxs5("span", { className: "relative inline-flex shrink-0 items-center justify-center", children: [
        /* @__PURE__ */ jsx8(
          "input",
          {
            type: "checkbox",
            className: cn(
              "peer border-input focus-visible:ring-primary checked:bg-primary checked:border-primary h-4 w-4 shrink-0 appearance-none rounded border bg-transparent shadow-sm focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
              className
            ),
            ref,
            ...props
          }
        ),
        /* @__PURE__ */ jsx8(
          Check,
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
import React7 from "react";
import { ChevronDown } from "lucide-react";
import { jsx as jsx9, jsxs as jsxs6 } from "react/jsx-runtime";
var Select = React7.forwardRef(
  ({ className, wrapperClassName, children, multiple, ...props }, ref) => {
    return /* @__PURE__ */ jsxs6("div", { className: cn("relative inline-block w-full", wrapperClassName), children: [
      /* @__PURE__ */ jsx9(
        "select",
        {
          multiple,
          className: cn(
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
      /* @__PURE__ */ jsx9(
        ChevronDown,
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
import React8 from "react";
import { jsx as jsx10 } from "react/jsx-runtime";
var ToggleSwitch = React8.forwardRef(
  ({ checked, onToggle, label, size = "md", className, ...props }, ref) => {
    const isMd = size === "md";
    return /* @__PURE__ */ jsx10(
      "button",
      {
        ref,
        type: "button",
        role: "switch",
        "aria-checked": checked,
        "aria-label": label,
        onClick: onToggle,
        className: cn(
          "focus-visible:ring-primary ring-offset-background relative inline-flex shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
          checked ? "bg-primary" : "bg-gray-200 dark:bg-gray-700",
          isMd ? "h-6 w-11" : "h-5 w-9",
          className
        ),
        ...props,
        children: /* @__PURE__ */ jsx10(
          "span",
          {
            "aria-hidden": "true",
            className: cn(
              "pointer-events-none absolute top-0.5 left-0 block rounded-full bg-white shadow-sm transition-transform",
              isMd ? cn("h-5 w-5", checked ? "translate-x-5" : "translate-x-0.5") : cn("h-4 w-4", checked ? "translate-x-4" : "translate-x-0.5")
            )
          }
        )
      }
    );
  }
);
ToggleSwitch.displayName = "ToggleSwitch";

// src/client/ui/LazyImage.tsx
import { useCallback, useEffect as useEffect4, useRef as useRef4, useState } from "react";
import { Fragment as Fragment2, jsx as jsx11 } from "react/jsx-runtime";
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
  const srcKey = `${src ?? ""}|${srcSet ?? ""}`;
  const [loadedKey, setLoadedKey] = useState(null);
  const [errorKey, setErrorKey] = useState(null);
  const [observedInView, setObservedInView] = useState(priority);
  const containerRef = useRef4(null);
  const isInView = priority || observedInView || typeof window !== "undefined" && typeof IntersectionObserver === "undefined";
  const isLoaded = loadedKey === srcKey;
  const hasError = errorKey === srcKey;
  const isVisible = priority || isLoaded || hasError;
  const handleImgRef = useCallback(
    (img) => {
      if (img?.complete && img.naturalWidth > 0) {
        setLoadedKey(srcKey);
      }
    },
    [srcKey]
  );
  useEffect4(() => {
    if (isInView) return;
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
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
  if (hasError && fallback) return /* @__PURE__ */ jsx11(Fragment2, { children: fallback });
  const priorityProps = priority ? { fetchPriority: "high" } : {};
  return /* @__PURE__ */ jsx11(
    "div",
    {
      ref: containerRef,
      className: cn("bg-muted relative overflow-hidden", className),
      style,
      children: isInView && /* @__PURE__ */ jsx11(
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
          className: cn(
            "block w-full",
            !priority && "transition-opacity duration-500 motion-reduce:transition-none",
            style?.aspectRatio ? "h-full" : "h-auto",
            objectFit === "contain" ? "object-contain" : objectFit === "contain-mobile" ? "object-contain md:object-cover" : "object-cover",
            isVisible ? "opacity-100" : "opacity-0"
          ),
          ...props,
          onLoad: (e) => {
            setLoadedKey(srcKey);
            onLoad?.(e);
          },
          onError: (e) => {
            setErrorKey(srcKey);
            onError?.(e);
          }
        }
      )
    }
  );
}

// src/client/ui/ErrorBoundary.tsx
import { Component } from "react";
import { jsx as jsx12, jsxs as jsxs7 } from "react/jsx-runtime";
function areResetKeysDifferent(prev, next) {
  if (prev === next) return false;
  if (!prev || !next) return true;
  if (prev.length !== next.length) return true;
  for (let i = 0; i < prev.length; i++) {
    if (!Object.is(prev[i], next[i])) return true;
  }
  return false;
}
var ErrorBoundary = class extends Component {
  state = { hasError: false, error: null };
  static getDerivedStateFromError(error) {
    const message = typeof error === "string" && error ? error : typeof error === "number" || typeof error === "boolean" ? String(error) : "Unknown error";
    const normalized = error instanceof Error ? error : new Error(message);
    return { hasError: true, error: normalized };
  }
  componentDidCatch(error, info) {
    this.props.onError?.(error, info);
  }
  componentDidUpdate(prevProps) {
    if (this.state.hasError && areResetKeysDifferent(prevProps.resetKeys, this.props.resetKeys)) {
      this.handleReset();
    }
  }
  handleReset = () => {
    this.props.onReset?.();
    this.setState({ hasError: false, error: null });
  };
  render() {
    if (this.state.hasError) {
      const error = this.state.error ?? new Error("Unknown error");
      if (typeof this.props.fallback === "function") {
        return this.props.fallback(error, this.handleReset);
      }
      if (this.props.fallback !== void 0) {
        return this.props.fallback;
      }
      return /* @__PURE__ */ jsx12(
        "div",
        {
          role: "alert",
          className: "bg-background text-foreground flex min-h-[240px] flex-col items-center justify-center p-6 text-center",
          children: /* @__PURE__ */ jsxs7("div", { className: "bg-card text-card-foreground border-border w-full max-w-md rounded-xl border p-6 shadow-sm", children: [
            /* @__PURE__ */ jsx12("h2", { className: "mb-2 text-lg font-semibold", children: this.props.title ?? "Something went wrong" }),
            /* @__PURE__ */ jsx12("p", { className: "text-muted-foreground mb-4 text-sm", children: this.props.description ?? "An unexpected error occurred while rendering this page." }),
            /* @__PURE__ */ jsx12(
              "button",
              {
                type: "button",
                onClick: this.handleReset,
                className: "bg-primary text-primary-foreground focus-visible:ring-ring inline-flex h-9 items-center justify-center rounded-md px-4 text-sm font-medium transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:outline-none",
                children: this.props.retryLabel ?? "Try again"
              }
            )
          ] })
        }
      );
    }
    return this.props.children;
  }
};

// src/client/ui/Card.tsx
import React11 from "react";
import { jsx as jsx13 } from "react/jsx-runtime";
var Card = React11.forwardRef(
  ({ className, ...props }, ref) => /* @__PURE__ */ jsx13(
    "div",
    {
      ref,
      className: cn(
        "bg-card text-card-foreground border-border rounded-xl border shadow-sm",
        className
      ),
      ...props
    }
  )
);
Card.displayName = "Card";
var CardHeader = React11.forwardRef(
  ({ className, ...props }, ref) => /* @__PURE__ */ jsx13("div", { ref, className: cn("flex flex-col space-y-1.5 p-6", className), ...props })
);
CardHeader.displayName = "CardHeader";
var CardTitle = React11.forwardRef(({ className, ...props }, ref) => /* @__PURE__ */ jsx13("h3", { ref, className: cn("leading-none font-semibold tracking-tight", className), ...props }));
CardTitle.displayName = "CardTitle";
var CardContent = React11.forwardRef(
  ({ className, ...props }, ref) => /* @__PURE__ */ jsx13("div", { ref, className: cn("p-6 pt-0", className), ...props })
);
CardContent.displayName = "CardContent";
var CardFooter = React11.forwardRef(
  ({ className, ...props }, ref) => /* @__PURE__ */ jsx13("div", { ref, className: cn("flex items-center p-6 pt-0", className), ...props })
);
CardFooter.displayName = "CardFooter";

// src/client/ui/Input.tsx
import React12 from "react";
import { jsx as jsx14 } from "react/jsx-runtime";
var Input = React12.forwardRef(
  ({ className, type = "text", ...props }, ref) => {
    return /* @__PURE__ */ jsx14(
      "input",
      {
        type,
        className: cn(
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
import React13 from "react";
import { jsx as jsx15 } from "react/jsx-runtime";
var Textarea = React13.forwardRef(
  ({ className, ...props }, ref) => {
    return /* @__PURE__ */ jsx15(
      "textarea",
      {
        className: cn(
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
import React14 from "react";
import { jsx as jsx16 } from "react/jsx-runtime";
var Badge = React14.forwardRef(
  ({ className, variant = "default", ...props }, ref) => {
    return /* @__PURE__ */ jsx16(
      "span",
      {
        ref,
        className: cn(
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
export {
  ApiClient,
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  Checkbox,
  ConfirmModal,
  ErrorBoundary,
  Input,
  LazyImage,
  LinkifiedText,
  Modal,
  Pagination,
  Select,
  Skeleton,
  Textarea,
  ToastContainer,
  ToggleSwitch,
  buildPageList,
  createConfirmStore,
  createToastStore,
  lockBodyScroll,
  useClickOutside
};
//# sourceMappingURL=index.js.map