"use strict";Object.defineProperty(exports, "__esModule", {value: true}); function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } }







var _chunkV57OBIVJcjs = require('../chunk-V57OBIVJ.cjs');

// src/shared/generateId.ts
var _uuidv7 = require('uuidv7');
function generateId() {
  return _uuidv7.uuidv7.call(void 0, );
}

// src/shared/slug.ts
function createSlug(text, fallback = "untitled") {
  if (!text) return fallback;
  const slug = text.normalize("NFC").toLowerCase().trim().replace(/[^\w\s가-힣ㄱ-ㅎㅏ-ㅣ-]/g, "").replace(/[\s_]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  return slug || fallback;
}
function createUniqueSlug(text, existingSlugs, fallback = "untitled") {
  const base = createSlug(text, fallback);
  const existingSet = new Set(existingSlugs);
  if (!existingSet.has(base)) return base;
  let counter = 2;
  while (existingSet.has(`${base}-${counter}`)) {
    counter++;
  }
  return `${base}-${counter}`;
}

// src/shared/errors/getErrorMessage.ts
function getErrorMessage(err, fallback) {
  if (err instanceof Error && err.message.trim()) {
    return err.message.trim();
  }
  return fallback;
}

// src/shared/text/stripMarkdown.ts
function stripHtmlTagsLinear(input) {
  let text = input.replace(/<!--[\s\S]*?-->/g, "");
  let prev;
  let guard = 0;
  do {
    prev = text;
    text = text.replace(/<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s+[^<>]*)?\/?>/g, "");
    guard++;
  } while (text !== prev && guard < 10);
  return text;
}
function stripMarkdownLinks(input) {
  let result = "";
  let i = 0;
  const len = input.length;
  while (i < len) {
    const isImage = input[i] === "!" && input[i + 1] === "[";
    const bracketStart = isImage ? i + 1 : input[i] === "[" ? i : -1;
    if (bracketStart !== -1) {
      const bracketEnd = input.indexOf("]", bracketStart + 1);
      if (bracketEnd !== -1 && input[bracketEnd + 1] === "(") {
        let depth = 1;
        let j = bracketEnd + 2;
        const maxEnd = Math.min(len, bracketEnd + 2050);
        while (j < maxEnd && depth > 0) {
          const ch = input[j];
          if (ch === "\n" || ch === "\r" || ch === " " || ch === "	") break;
          if (ch === "(") depth++;
          else if (ch === ")") depth--;
          j++;
        }
        if (depth === 0) {
          const label = input.slice(bracketStart + 1, bracketEnd);
          if (isImage || label.length > 0) {
            result += label;
            i = j;
            continue;
          }
        }
      }
    }
    result += _nullishCoalesce(input[i], () => ( ""));
    i++;
  }
  return result;
}
function stripMarkdown(content) {
  if (!content) return "";
  let text = content;
  text = text.replace(/```[\s\S]*?```/g, "");
  const inlineCodeSpans = [];
  text = text.replace(/`([^`\n]+)`/g, (_match, code) => {
    const idx = inlineCodeSpans.length;
    inlineCodeSpans.push(code);
    return `ZCORECODEPLACEHOLDER${idx}END`;
  });
  text = text.replace(/^[ \t]*([-*_])(?:[ \t]*\1){2,}[ \t]*$/gm, "");
  text = stripHtmlTagsLinear(text);
  text = stripMarkdownLinks(text);
  text = text.replace(/^#{1,6}\s+/gm, "");
  text = text.replace(/^>\s+/gm, "");
  text = text.replace(/\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/gi, "");
  text = text.replace(/~~([^~\n]+)~~/g, "$1");
  text = text.replace(/(\*\*|__)([^\s*_](?:[^\n]*?[^\s*_])?)\1/g, "$2");
  text = text.replace(/\*([^\s*](?:[^*\n]*?[^\s*])?)\*/g, "$1");
  text = text.replace(/(?<!\w)_([^\s_](?:[^_\n]*?[^\s_])?)_(?!\w)/g, "$1");
  text = text.replace(/^\s*[-+*]\s+/gm, "");
  text = text.replace(/^\s*\d+\.\s+/gm, "");
  text = text.replace(/^\s*\|.*$/gm, "");
  if (inlineCodeSpans.length > 0) {
    text = text.replace(/ZCORECODEPLACEHOLDER(\d+)END/g, (_m, idxStr) => {
      return _nullishCoalesce(inlineCodeSpans[Number(idxStr)], () => ( ""));
    });
  }
  text = text.replace(/\s+/g, " ");
  return text.trim();
}

// src/shared/text/obfuscate.ts
var obfuscate = (data) => {
  try {
    const encoded = encodeURIComponent(data);
    let result = "";
    for (let i = 0; i < encoded.length; i++) {
      result += String.fromCharCode(encoded.charCodeAt(i) + 13);
    }
    return btoa(result);
  } catch (e) {
    return "";
  }
};
var deobfuscate = (obfuscated) => {
  try {
    const decoded = atob(obfuscated);
    let result = "";
    for (let i = 0; i < decoded.length; i++) {
      const shifted = decoded.charCodeAt(i) - 13;
      if (shifted < 0 || shifted > 127) {
        return "";
      }
      result += String.fromCharCode(shifted);
    }
    return decodeURIComponent(result);
  } catch (e2) {
    return "";
  }
};

// src/shared/text/readingTime.ts
function estimateReadingTime(text) {
  if (!text) return 1;
  const cleaned = stripMarkdown(text);
  const koreanChars = (_nullishCoalesce(cleaned.match(/[가-힣ㄱ-ㅎㅏ-ㅣ]/g), () => ( []))).length;
  const nonKorean = cleaned.replace(/[가-힣ㄱ-ㅎㅏ-ㅣ]/g, " ");
  const englishWords = nonKorean.split(/\s+/).filter(Boolean).length;
  const minutes = koreanChars / 500 + englishWords / 200;
  return Math.max(1, Math.round(minutes));
}

// src/shared/date/formatDate.ts
var LOCALE_MAP = {
  en: "en-US",
  ko: "ko-KR"
};
var DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
var MAX_CACHE_SIZE = 50;
var longFormatters = /* @__PURE__ */ new Map();
var shortFormatters = /* @__PURE__ */ new Map();
function resolveLocale(locale) {
  return _nullishCoalesce(LOCALE_MAP[locale], () => ( locale));
}
function getCachedDateFormatter(cache, locale, options) {
  const existing = cache.get(locale);
  if (existing) return existing;
  let formatter;
  try {
    formatter = new Intl.DateTimeFormat(locale, options);
  } catch (e3) {
    formatter = new Intl.DateTimeFormat("en-US", options);
  }
  if (cache.size >= MAX_CACHE_SIZE) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== void 0) {
      cache.delete(oldestKey);
    }
  }
  cache.set(locale, formatter);
  return formatter;
}
function parseDateSafely(input) {
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : input;
  }
  if (typeof input === "string") {
    const match = DATE_ONLY_REGEX.exec(input.trim());
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]) - 1;
      const day = Number(match[3]);
      const localDate = /* @__PURE__ */ new Date(0);
      localDate.setFullYear(year, month, day);
      localDate.setHours(0, 0, 0, 0);
      if (Number.isNaN(localDate.getTime()) || localDate.getFullYear() !== year || localDate.getMonth() !== month || localDate.getDate() !== day) {
        return null;
      }
      return localDate;
    }
  }
  const parsed = new Date(input);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
function formatDate(dateStr, locale = "en") {
  const date = parseDateSafely(dateStr);
  if (!date) return "";
  const resolved = resolveLocale(locale);
  const formatter = getCachedDateFormatter(longFormatters, resolved, {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
  return formatter.format(date);
}
function formatDateShort(dateStr, locale = "en") {
  const date = parseDateSafely(dateStr);
  if (!date) return "";
  const resolved = resolveLocale(locale);
  const formatter = getCachedDateFormatter(shortFormatters, resolved, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
  return formatter.format(date).replace(/\s/g, "");
}

// src/shared/date/timeAgo.ts
var MAX_CACHE_SIZE2 = 50;
var relativeFormatters = /* @__PURE__ */ new Map();
function getRelativeFormatter(locale) {
  const existing = relativeFormatters.get(locale);
  if (existing) return existing;
  let rtf;
  try {
    rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  } catch (e4) {
    rtf = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });
  }
  if (relativeFormatters.size >= MAX_CACHE_SIZE2) {
    const oldestKey = relativeFormatters.keys().next().value;
    if (oldestKey !== void 0) {
      relativeFormatters.delete(oldestKey);
    }
  }
  relativeFormatters.set(locale, rtf);
  return rtf;
}
var DIVISIONS = [
  { amount: 60, name: "seconds" },
  { amount: 60, name: "minutes" },
  { amount: 24, name: "hours" },
  { amount: 7, name: "days" },
  { amount: 4.34524, name: "weeks" },
  { amount: 12, name: "months" },
  { amount: Number.POSITIVE_INFINITY, name: "years" }
];
function timeAgo(dateStr, locale = "en", now) {
  const date = parseDateSafely(dateStr);
  if (!date) return "";
  const resolved = resolveLocale(locale);
  const rtf = getRelativeFormatter(resolved);
  let duration = (date.getTime() - (_nullishCoalesce(now, () => ( Date.now())))) / 1e3;
  for (const division of DIVISIONS) {
    if (Math.round(Math.abs(duration)) < division.amount) {
      return rtf.format(Math.round(duration), division.name);
    }
    duration /= division.amount;
  }
  return "";
}



















exports.ApiError = _chunkV57OBIVJcjs.ApiError; exports.cn = _chunkV57OBIVJcjs.cn; exports.createMaskedError = _chunkV57OBIVJcjs.createMaskedError; exports.createSlug = createSlug; exports.createUniqueSlug = createUniqueSlug; exports.deobfuscate = deobfuscate; exports.estimateReadingTime = estimateReadingTime; exports.extractResponseError = _chunkV57OBIVJcjs.extractResponseError; exports.formatDate = formatDate; exports.formatDateShort = formatDateShort; exports.generateId = generateId; exports.getErrorMessage = getErrorMessage; exports.handleApiError = _chunkV57OBIVJcjs.handleApiError; exports.isAbortError = _chunkV57OBIVJcjs.isAbortError; exports.obfuscate = obfuscate; exports.parseLinkSegments = _chunkV57OBIVJcjs.parseLinkSegments; exports.stripMarkdown = stripMarkdown; exports.timeAgo = timeAgo;
//# sourceMappingURL=index.cjs.map