import { describe, it, expect, vi, afterEach } from "vitest";
import dns from "node:dns/promises";
import { resolveJwtSecret, isPrivateOrReservedIp, assertSafeUrl, safeFetch } from "../security.js";

describe("resolveJwtSecret", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns configured secret when valid", () => {
    expect(resolveJwtSecret("super-secret-jwt-key-1234567890-abcdef", "production")).toBe(
      "super-secret-jwt-key-1234567890-abcdef",
    );
  });

  it("throws in production when secret is missing, too short, or weak placeholder", () => {
    expect(() => resolveJwtSecret(undefined, "production")).toThrow(/JWT_SECRET/);
    expect(() => resolveJwtSecret("short", "production")).toThrow(/JWT_SECRET/);
    expect(() => resolveJwtSecret("please-change-this", "production")).toThrow(/weak|placeholder/i);
    expect(() => resolveJwtSecret("0000000000000000", "production")).toThrow(/weak|placeholder/i);
  });

  it("generates an ephemeral random secret in development when unset", () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const generated = resolveJwtSecret(undefined, "development");
    expect(generated.length).toBeGreaterThanOrEqual(32);
  });
});

describe("isPrivateOrReservedIp", () => {
  it("blocks IPv4 private, loopback, link-local, CGNAT, benchmark, test-net, and unspecified ranges", () => {
    expect(isPrivateOrReservedIp("127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("127.255.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("0.0.0.0")).toBe(true);
    expect(isPrivateOrReservedIp("10.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("172.16.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("192.168.1.1")).toBe(true);
    expect(isPrivateOrReservedIp("169.254.169.254")).toBe(true);
    expect(isPrivateOrReservedIp("100.64.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("198.18.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("192.0.2.1")).toBe(true);
  });

  it("blocks IPv6 loopback, expanded IPv4-mapped, NAT64, 6to4, site-local, and malformed inputs", () => {
    expect(isPrivateOrReservedIp("::1")).toBe(true);
    expect(isPrivateOrReservedIp("[::1]")).toBe(true);
    expect(isPrivateOrReservedIp("0::1")).toBe(true);
    expect(isPrivateOrReservedIp("::0")).toBe(true);
    expect(isPrivateOrReservedIp("::127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("::ffff:127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("::ffff:7f00:1")).toBe(true);
    expect(isPrivateOrReservedIp("0:0:0:0:0:ffff:127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("64:ff9b::127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("64:ff9b:1::8.8.8.8")).toBe(true);
    expect(isPrivateOrReservedIp("2002:7f00:1::")).toBe(true);
    expect(isPrivateOrReservedIp("2001:db8::1")).toBe(true);
    expect(isPrivateOrReservedIp("fc00::1")).toBe(true);
    expect(isPrivateOrReservedIp("fe80::1")).toBe(true);
    expect(isPrivateOrReservedIp("fec0::1")).toBe(true);
    expect(isPrivateOrReservedIp("ff02::1")).toBe(true);
    expect(isPrivateOrReservedIp("::ffff:808zzz:808zzz")).toBe(true);
  });

  it("allows public IPv4 and IPv6 addresses without false positives on leading-zero hextets", () => {
    expect(isPrivateOrReservedIp("8.8.8.8")).toBe(false);
    expect(isPrivateOrReservedIp("1.1.1.1")).toBe(false);
    expect(isPrivateOrReservedIp("2606:4700:4700::1111")).toBe(false);
    expect(isPrivateOrReservedIp("::ffff:8.8.8.8")).toBe(false);
    expect(isPrivateOrReservedIp("fc::1")).toBe(false);
    expect(isPrivateOrReservedIp("fe8::1")).toBe(false);
    expect(isPrivateOrReservedIp("ff::1")).toBe(false);
  });
});

describe("assertSafeUrl", () => {
  it("rejects non-http protocols, localhost, and reserved IP literals", async () => {
    await expect(assertSafeUrl("file:///etc/passwd")).rejects.toThrow("ERR_INVALID_PROTOCOL");
    await expect(assertSafeUrl("http://localhost:3000")).rejects.toThrow("ERR_LOCALHOST_FORBIDDEN");
    await expect(assertSafeUrl("http://127.0.0.2/admin")).rejects.toThrow(
      "ERR_PRIVATE_IP_FORBIDDEN",
    );
    await expect(assertSafeUrl("http://[::ffff:127.0.0.1]/")).rejects.toThrow(
      "ERR_PRIVATE_IP_FORBIDDEN",
    );
    await expect(assertSafeUrl("http://[64:ff9b::127.0.0.1]/")).rejects.toThrow(
      "ERR_PRIVATE_IP_FORBIDDEN",
    );
    await expect(assertSafeUrl("http://198.18.0.1/")).rejects.toThrow("ERR_PRIVATE_IP_FORBIDDEN");
  });

  it("allows localhost when allowLocal is true", async () => {
    const parsed = await assertSafeUrl("http://localhost:3000/api", true);
    expect(parsed.hostname).toBe("localhost");
  });
});

describe("safeFetch", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("strips sensitive headers on cross-origin redirects and converts POST 302 to GET", async () => {
    vi.spyOn(dns, "lookup").mockResolvedValue([{ address: "93.184.216.34", family: 4 }] as never);
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { location: "https://other.example.org/final" },
        }),
      )
      .mockResolvedValueOnce(new Response("done", { status: 200 }));
    vi.stubGlobal("fetch", fetchSpy);

    const res = await safeFetch("https://origin.example.com/start", {
      method: "POST",
      headers: {
        Authorization: "Bearer top-secret",
        Cookie: "sid=abc",
        "X-Custom": "keep-me",
        "Content-Type": "application/json",
      },
      body: '{"a":1}',
    });

    expect(res.status).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    const [secondUrl, secondInit] = fetchSpy.mock.calls[1]!;
    expect(secondUrl).toBe("https://other.example.org/final");
    expect(secondInit.method).toBe("GET");
    expect(secondInit.body).toBeUndefined();
    const secondHeaders = secondInit.headers as Headers;
    expect(secondHeaders.get("authorization")).toBeNull();
    expect(secondHeaders.get("cookie")).toBeNull();
    expect(secondHeaders.get("content-type")).toBeNull();
    expect(secondHeaders.get("x-custom")).toBe("keep-me");
  });

  it("blocks redirects pointing to private IPs and enforces maxRedirects", async () => {
    vi.spyOn(dns, "lookup").mockResolvedValue([{ address: "93.184.216.34", family: 4 }] as never);
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: { location: "http://169.254.169.254/latest/meta-data" },
      }),
    );
    vi.stubGlobal("fetch", fetchSpy);

    await expect(safeFetch("https://example.com/redirect")).rejects.toThrow(
      "ERR_PRIVATE_IP_FORBIDDEN",
    );

    fetchSpy.mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: { location: "https://example.com/loop" },
      }),
    );
    await expect(safeFetch("https://example.com/loop", { maxRedirects: 1 })).rejects.toThrow(
      "ERR_TOO_MANY_REDIRECTS",
    );
  });
});
