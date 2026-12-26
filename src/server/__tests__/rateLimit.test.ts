import { describe, it, expect } from "vitest";
import { extractClientIp, createMemoryRateLimiter } from "../rateLimit.js";

describe("extractClientIp", () => {
  it("ignores proxy headers when trustProxy is false", () => {
    const headers = new Headers({
      "x-forwarded-for": "203.0.113.9, 198.51.100.2",
      "x-real-ip": "1.2.3.4",
    });
    expect(extractClientIp(headers, "127.0.0.1", false)).toBe("127.0.0.1");
  });

  it("reads CF-Connecting-IP, X-Real-IP, or rightmost X-Forwarded-For when trustProxy is true", () => {
    expect(
      extractClientIp(
        new Headers({ "cf-connecting-ip": "198.51.100.5", "x-forwarded-for": "9.9.9.9" }),
        "127.0.0.1",
        true,
      ),
    ).toBe("198.51.100.5");

    expect(
      extractClientIp(
        new Headers({ "x-forwarded-for": "spoofed.1.1.1, 203.0.113.42" }),
        "127.0.0.1",
        true,
      ),
    ).toBe("203.0.113.42");
  });
});

describe("createMemoryRateLimiter", () => {
  it("blocks requests exceeding max within window and resets after window passes", () => {
    const limiter = createMemoryRateLimiter({ windowMs: 10_000, max: 2 });
    try {
      const t0 = 1_000_000;
      expect(limiter.check("ip-1", t0)).toMatchObject({ allowed: true, remaining: 1 });
      expect(limiter.check("ip-1", t0 + 100)).toMatchObject({ allowed: true, remaining: 0 });
      const blocked = limiter.check("ip-1", t0 + 200);
      expect(blocked.allowed).toBe(false);
      expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

      // After window expiration
      expect(limiter.check("ip-1", t0 + 10_001)).toMatchObject({ allowed: true, remaining: 1 });
    } finally {
      limiter.dispose();
    }
  });
});
