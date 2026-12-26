"use strict";Object.defineProperty(exports, "__esModule", {value: true}); function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } var _class;// src/shared/cn.ts
var _clsx = require('clsx');
var _tailwindmerge = require('tailwind-merge');
var customTwMerge = _tailwindmerge.extendTailwindMerge.call(void 0, {
  extend: {
    classGroups: {
      "bg-image": [{ "bg-gradient-to": ["t", "tr", "r", "br", "b", "bl", "l", "tl"] }]
    }
  }
});
function cn(...inputs) {
  return customTwMerge(_clsx.clsx.call(void 0, inputs));
}

// src/shared/errors/ApiError.ts
var API_ERROR_BRAND = /* @__PURE__ */ Symbol.for("@zebra/core/ApiError");
var ApiError = (_class = class _ApiError extends Error {
  __init() {this[API_ERROR_BRAND] = true}
  
  
  constructor(message, status, details, options) {
    super(message, options);_class.prototype.__init.call(this);;
    Object.setPrototypeOf(this, new.target.prototype);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
  /**
   * Cross-bundle safe type guard for ApiError instances.
   */
  static isApiError(error) {
    if (error instanceof _ApiError) return true;
    return typeof error === "object" && error !== null && API_ERROR_BRAND in error && typeof error.status === "number";
  }
}, _class);

// src/shared/errors/handleApiError.ts
async function extractResponseError(response, fallback) {
  let parsed;
  let rawText = "";
  if (typeof response.text === "function") {
    rawText = await response.text().catch(() => "");
    if (!rawText) {
      return { message: fallback };
    }
    try {
      parsed = JSON.parse(rawText);
    } catch (e2) {
      const prefix = rawText.slice(0, 16384);
      const lower = prefix.toLowerCase();
      const titleStart = lower.indexOf("<title");
      if (titleStart !== -1) {
        const tagClose = lower.indexOf(">", titleStart);
        const titleEnd = tagClose !== -1 ? lower.indexOf("</title>", tagClose + 1) : -1;
        if (tagClose !== -1 && titleEnd !== -1) {
          const title = prefix.slice(tagClose + 1, titleEnd).trim();
          if (title) {
            return { message: title.slice(0, 500) };
          }
        }
      }
      const trimmed = rawText.trim();
      if (!trimmed.startsWith("<") && trimmed.length > 0 && trimmed.length < 200) {
        return { message: trimmed };
      }
      return { message: fallback };
    }
  } else if (typeof response.json === "function") {
    try {
      parsed = await response.json();
    } catch (e3) {
      return { message: fallback };
    }
  } else {
    return { message: fallback };
  }
  if (typeof parsed === "object" && parsed !== null) {
    const obj = parsed;
    if (typeof obj.error === "string" && obj.error.trim()) {
      return { message: obj.error.trim(), details: parsed };
    }
    if (typeof obj.error === "object" && obj.error !== null) {
      const nested = obj.error;
      if (typeof nested.message === "string" && nested.message.trim()) {
        return { message: nested.message.trim(), details: parsed };
      }
    }
    if (typeof obj.message === "string" && obj.message.trim()) {
      return { message: obj.message.trim(), details: parsed };
    }
    return { message: fallback, details: parsed };
  }
  return { message: fallback };
}
async function handleApiError(response, defaultMessage = "API request failed") {
  const fallback = response.statusText ? `${defaultMessage}: ${response.statusText}` : defaultMessage;
  const { message, details } = await extractResponseError(response, fallback);
  throw new ApiError(message, response.status, details);
}

// src/shared/errors/maskError.ts
var isAbortError = (err) => typeof err === "object" && err !== null && "name" in err && err.name === "AbortError";
var defaultLogger = (e) => {
  console.error("[Internal Error Log]:", e);
};
var createMaskedError = (err, defaultMessage = "An unexpected error occurred.", options = {}) => {
  if (ApiError.isApiError(err)) {
    if (options.maskServerErrors && err.status >= 500) {
      if (options.logger !== null) {
        (_nullishCoalesce(options.logger, () => ( defaultLogger)))(err);
      }
      return new ApiError(defaultMessage, err.status, { code: "INTERNAL_ERROR" });
    }
    return err;
  }
  if (isAbortError(err)) {
    return err;
  }
  if (options.logger !== null) {
    (_nullishCoalesce(options.logger, () => ( defaultLogger)))(err);
  }
  return new ApiError(defaultMessage, 500, { code: "INTERNAL_ERROR" });
};

// src/shared/text/linkify.ts
var URL_SPLIT_REGEX = /(https?:\/\/[^\s]+)/;
var TRAILING_PUNCTUATION_REGEX = /[.,!?;:'")\]}>]+$/;
function isValidHttpUrl(candidate) {
  try {
    const parsed = new URL(candidate);
    return (parsed.protocol === "http:" || parsed.protocol === "https:") && Boolean(parsed.hostname);
  } catch (e4) {
    return false;
  }
}
function trimTrailingPunctuation(raw) {
  let url = raw;
  let trailing = "";
  while (TRAILING_PUNCTUATION_REGEX.test(url)) {
    const lastChar = url.slice(-1);
    if (lastChar === ")") {
      const openCount = (_nullishCoalesce(url.match(/\(/g), () => ( []))).length;
      const closeCount = (_nullishCoalesce(url.match(/\)/g), () => ( []))).length;
      if (closeCount <= openCount) break;
    }
    trailing = lastChar + trailing;
    url = url.slice(0, -1);
  }
  return { url, trailing };
}
function parseLinkSegments(text) {
  if (!text) return [];
  const parts = text.split(URL_SPLIT_REGEX);
  const segments = [];
  const pushPlain = (plain) => {
    if (!plain) return;
    const last = segments[segments.length - 1];
    if (last && !last.isUrl) {
      last.text += plain;
    } else {
      segments.push({ text: plain, isUrl: false });
    }
  };
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (!part) continue;
    if (i % 2 === 1) {
      const { url, trailing } = trimTrailingPunctuation(part);
      if (isValidHttpUrl(url)) {
        segments.push({ text: url, isUrl: true });
        pushPlain(trailing);
      } else {
        pushPlain(part);
      }
    } else {
      pushPlain(part);
    }
  }
  return segments;
}









exports.cn = cn; exports.ApiError = ApiError; exports.extractResponseError = extractResponseError; exports.handleApiError = handleApiError; exports.isAbortError = isAbortError; exports.createMaskedError = createMaskedError; exports.parseLinkSegments = parseLinkSegments;
//# sourceMappingURL=chunk-V57OBIVJ.cjs.map