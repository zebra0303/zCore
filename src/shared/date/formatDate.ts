/** Map of short locale codes to full BCP 47 tags. */
const LOCALE_MAP: Record<string, string> = {
  en: "en-US",
  ko: "ko-KR",
};

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const MAX_CACHE_SIZE = 50;
const longFormatters = new Map<string, Intl.DateTimeFormat>();
const shortFormatters = new Map<string, Intl.DateTimeFormat>();

/** Resolve a short locale code to BCP 47 tag. */
export function resolveLocale(locale: string): string {
  return LOCALE_MAP[locale] ?? locale;
}

/** Bound module-level formatter cache size so arbitrary user locales cannot leak memory. */
function getCachedDateFormatter(
  cache: Map<string, Intl.DateTimeFormat>,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const existing = cache.get(locale);
  if (existing) return existing;

  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat(locale, options);
  } catch {
    // Fallback to en-US when an invalid BCP 47 tag is passed (e.g. "en_US")
    formatter = new Intl.DateTimeFormat("en-US", options);
  }
  if (cache.size >= MAX_CACHE_SIZE) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }
  cache.set(locale, formatter);
  return formatter;
}

/**
 * Parse date inputs safely, constructing YYYY-MM-DD as local midnight to prevent
 * negative-UTC timezone off-by-one shifts and rejecting calendar rollovers (e.g. 2026-02-31).
 */
export function parseDateSafely(input: string | number | Date): Date | null {
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : input;
  }
  if (typeof input === "string") {
    const match = DATE_ONLY_REGEX.exec(input.trim());
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]) - 1;
      const day = Number(match[3]);
      const localDate = new Date(0);
      // Use setFullYear to preserve years < 100 without JS adding 1900
      localDate.setFullYear(year, month, day);
      localDate.setHours(0, 0, 0, 0);
      // Reject calendar rollovers such as 2026-02-31 -> 2026-03-03
      if (
        Number.isNaN(localDate.getTime()) ||
        localDate.getFullYear() !== year ||
        localDate.getMonth() !== month ||
        localDate.getDate() !== day
      ) {
        return null;
      }
      return localDate;
    }
  }
  const parsed = new Date(input);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Format a date string as a long date (e.g. "March 9, 2026" or "2026년 3월 9일").
 * Returns empty string for invalid date inputs instead of throwing RangeError.
 * @param dateStr - ISO date string, YYYY-MM-DD, timestamp, or Date
 * @param locale - BCP 47 locale or short code ("en", "ko")
 */
export function formatDate(dateStr: string | number | Date, locale = "en"): string {
  const date = parseDateSafely(dateStr);
  if (!date) return "";

  const resolved = resolveLocale(locale);
  const formatter = getCachedDateFormatter(longFormatters, resolved, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  return formatter.format(date);
}

/**
 * Format a date string as a short date (e.g. "03/09/2026" or "2026.03.09").
 * Returns empty string for invalid date inputs instead of throwing RangeError.
 * @param dateStr - ISO date string, YYYY-MM-DD, timestamp, or Date
 * @param locale - BCP 47 locale or short code ("en", "ko")
 */
export function formatDateShort(dateStr: string | number | Date, locale = "en"): string {
  const date = parseDateSafely(dateStr);
  if (!date) return "";

  const resolved = resolveLocale(locale);
  const formatter = getCachedDateFormatter(shortFormatters, resolved, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(date).replace(/\s/g, "");
}
