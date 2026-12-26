import { describe, it, expect } from "vitest";
import { isCorsOriginAllowed, parseAllowedOrigins, createCorsDelegate } from "../cors.js";

describe("parseAllowedOrigins", () => {
  it("parses comma-separated origins and strips trailing slashes", () => {
    expect(parseAllowedOrigins("https://a.com/, http://localhost:5173/ , ")).toEqual([
      "https://a.com",
      "http://localhost:5173",
    ]);
    expect(parseAllowedOrigins(undefined)).toEqual([]);
  });
});

describe("isCorsOriginAllowed", () => {
  it("allows requests without Origin header", () => {
    expect(isCorsOriginAllowed(undefined, "example.com", [])).toBe(true);
  });

  it("allows explicitly configured origins", () => {
    expect(
      isCorsOriginAllowed("https://app.example.com", "api.example.com", [
        "https://app.example.com",
      ]),
    ).toBe(true);
  });

  it("allows same-origin when host and scheme match", () => {
    expect(
      isCorsOriginAllowed("https://example.com:8443", "example.com:8443", [], {
        requestProtocol: "https",
      }),
    ).toBe(true);
  });

  it("blocks scheme downgrade (http origin against https host)", () => {
    expect(
      isCorsOriginAllowed("http://example.com", "example.com", [], {
        requestProtocol: "https",
      }),
    ).toBe(false);
  });

  it("blocks cross-origin and non-http origins", () => {
    expect(isCorsOriginAllowed("https://evil.com", "example.com", [])).toBe(false);
    expect(isCorsOriginAllowed("javascript://example.com", "example.com", [])).toBe(false);
    expect(isCorsOriginAllowed("not-a-url", "example.com", [])).toBe(false);
  });
});

describe("createCorsDelegate", () => {
  const makeReq = (headers: Record<string, string>, protocol = "https") => ({
    protocol,
    header: (name: string) => {
      const lower = name.toLowerCase();
      return Object.entries(headers).find(([k]) => k.toLowerCase() === lower)?.[1];
    },
  });

  it("ignores X-Forwarded-Host when trustProxy is false", () => {
    const delegate = createCorsDelegate([], { trustProxy: false });
    const req = makeReq({
      Origin: "https://spoofed.com",
      Host: "real.example.com",
      "X-Forwarded-Host": "spoofed.com",
    });
    let result: { origin: boolean; credentials: boolean } | undefined;
    delegate(req, (_err, opts) => {
      result = opts;
    });
    expect(result).toEqual({ origin: false, credentials: true });
  });

  it("honors X-Forwarded-Host and X-Forwarded-Proto when trustProxy is true", () => {
    const delegate = createCorsDelegate([], { trustProxy: true });
    const req = makeReq(
      {
        Origin: "https://blog.example.com",
        Host: "127.0.0.1:3000",
        "X-Forwarded-Host": "blog.example.com",
        "X-Forwarded-Proto": "https",
      },
      "http",
    );
    let result: { origin: boolean; credentials: boolean } | undefined;
    delegate(req, (_err, opts) => {
      result = opts;
    });
    expect(result).toEqual({ origin: true, credentials: true });
  });
});
