import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { ApiClient } from "../ApiClient.js";

// Mock global fetch
const mockFetch = vi.fn();

describe("ApiClient", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", mockFetch);
    mockFetch.mockReset();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function okJson(data: unknown) {
    return Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve(data),
    } as Response);
  }

  function errorResponse(status: number, body?: unknown) {
    return Promise.resolve({
      ok: false,
      status,
      text: () => Promise.resolve(body ? JSON.stringify(body) : ""),
    } as Response);
  }

  it("GET: sends request with correct URL and headers", async () => {
    mockFetch.mockReturnValue(okJson({ id: 1 }));
    const api = new ApiClient({ baseUrl: "/api" });
    const result = await api.get<{ id: number }>("/users/1");

    expect(result).toEqual({ id: 1 });
    expect(mockFetch).toHaveBeenCalledWith(
      "/api/users/1",
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("POST: sends JSON body", async () => {
    mockFetch.mockReturnValue(okJson({ created: true }));
    const api = new ApiClient();
    await api.post("/items", { name: "test" });

    const [, opts] = mockFetch.mock.calls[0]!;
    expect(opts.method).toBe("POST");
    expect(opts.headers["Content-Type"]).toBe("application/json");
    expect(opts.body).toBe('{"name":"test"}');
  });

  it("PUT: sends JSON body", async () => {
    mockFetch.mockReturnValue(okJson({ updated: true }));
    const api = new ApiClient();
    await api.put("/items/1", { name: "updated" });

    const [, opts] = mockFetch.mock.calls[0]!;
    expect(opts.method).toBe("PUT");
    expect(opts.body).toBe('{"name":"updated"}');
  });

  it("DELETE: sends request", async () => {
    mockFetch.mockReturnValue(okJson({ deleted: true }));
    const api = new ApiClient();
    await api.delete("/items/1");

    const [, opts] = mockFetch.mock.calls[0]!;
    expect(opts.method).toBe("DELETE");
  });

  it("injects auth headers from getAuthHeaders", async () => {
    mockFetch.mockReturnValue(okJson({}));
    const api = new ApiClient({
      getAuthHeaders: () => ({ Authorization: "Bearer token123" }),
    });
    await api.get("/me");

    const [, opts] = mockFetch.mock.calls[0]!;
    expect(opts.headers.Authorization).toBe("Bearer token123");
  });

  it("throws on error response with parsed message", async () => {
    mockFetch.mockReturnValue(errorResponse(400, { error: "Invalid input" }));
    const api = new ApiClient();
    await expect(api.get("/fail")).rejects.toThrow("Invalid input");
  });

  it("calls onUnauthorized on 401", async () => {
    mockFetch.mockReturnValue(errorResponse(401, { error: "Unauthorized" }));
    const onUnauthorized = vi.fn();
    const api = new ApiClient({ onUnauthorized });

    await expect(api.get("/secret")).rejects.toThrow();
    expect(onUnauthorized).toHaveBeenCalledWith("/secret");
  });

  it("does not call onUnauthorized on non-401 errors", async () => {
    mockFetch.mockReturnValue(errorResponse(403, { error: "Forbidden" }));
    const onUnauthorized = vi.fn();
    const api = new ApiClient({ onUnauthorized });

    await expect(api.get("/forbidden")).rejects.toThrow();
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it("upload: sends FormData without Content-Type header", async () => {
    mockFetch.mockReturnValue(okJson({ url: "/uploads/file.png" }));
    const api = new ApiClient();
    const fd = new FormData();
    await api.upload("/upload", fd);

    const [, opts] = mockFetch.mock.calls[0]!;
    expect(opts.method).toBe("POST");
    expect(opts.headers["Content-Type"]).toBeUndefined();
    expect(opts.body).toBe(fd);
  });

  it("uses custom baseUrl", async () => {
    mockFetch.mockReturnValue(okJson({}));
    const api = new ApiClient({ baseUrl: "https://api.example.com/v2" });
    await api.get("/users");

    expect(mockFetch).toHaveBeenCalledWith("https://api.example.com/v2/users", expect.anything());
  });

  it("handles 204 No Content without throwing JSON parse error", async () => {
    mockFetch.mockReturnValue(
      Promise.resolve({
        ok: true,
        status: 204,
        headers: new Headers(),
        text: () => Promise.resolve(""),
      } as Response),
    );
    const api = new ApiClient();
    const res = await api.delete<unknown>("/items/1");
    expect(res).toBeUndefined();
  });

  it("parses nested AppError.toJSON error payloads", async () => {
    mockFetch.mockReturnValue(
      errorResponse(422, { success: false, error: { code: "VALIDATION", message: "Bad field" } }),
    );
    const api = new ApiClient();
    await expect(api.get("/validate")).rejects.toThrow("Bad field");
  });

  it("retries idempotent GET on 503 but does not auto-retry POST", async () => {
    mockFetch
      .mockReturnValueOnce(errorResponse(503, { error: "Temporary" }))
      .mockReturnValueOnce(okJson({ ok: true }));
    const api = new ApiClient({ retries: 1, retryDelay: 1 });
    const res = await api.get<{ ok: boolean }>("/health");
    expect(res).toEqual({ ok: true });
    expect(mockFetch).toHaveBeenCalledTimes(2);

    mockFetch.mockReset();
    mockFetch.mockReturnValue(errorResponse(503, { error: "Temporary" }));
    await expect(api.post("/orders", { qty: 1 })).rejects.toThrow("Temporary");
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("preserves falsy JSON bodies such as false and 0", async () => {
    mockFetch.mockReturnValue(okJson({ ok: true }));
    const api = new ApiClient();
    await api.patch("/flag", false);
    const [, opts] = mockFetch.mock.calls[0]!;
    expect(opts.method).toBe("PATCH");
    expect(opts.body).toBe("false");
  });

  it("deduplicates case-insensitive headers and strips content-type on upload", async () => {
    mockFetch.mockReturnValue(okJson({ ok: true }));
    const api = new ApiClient({ getAuthHeaders: () => ({ Authorization: "Bearer old" }) });
    await api.post(
      "/items",
      { a: 1 },
      { headers: { "content-type": "application/merge-patch+json", authorization: "Bearer new" } },
    );
    const [, opts] = mockFetch.mock.calls[0]!;
    const reqHeaders = opts.headers as Record<string, string>;
    expect(Object.keys(reqHeaders).filter((k) => k.toLowerCase() === "content-type")).toHaveLength(
      1,
    );
    expect(Object.keys(reqHeaders).filter((k) => k.toLowerCase() === "authorization")).toHaveLength(
      1,
    );

    mockFetch.mockReset();
    mockFetch.mockReturnValue(okJson({ ok: true }));
    const fd = new FormData();
    await api.upload("/upload", fd, { headers: { "content-type": "multipart/form-data" } });
    const [, uploadOpts] = mockFetch.mock.calls[0]!;
    const uploadHeaders = uploadOpts.headers as Record<string, string>;
    expect(Object.keys(uploadHeaders).some((k) => k.toLowerCase() === "content-type")).toBe(false);
  });

  it("retries 429 respecting Retry-After header and wraps invalid JSON 200 as ApiError", async () => {
    mockFetch
      .mockResolvedValueOnce(
        new Response("rate limited", { status: 429, headers: { "retry-after": "0" } }),
      )
      .mockReturnValueOnce(okJson({ ok: true }));
    const api = new ApiClient({ retries: 1, retryDelay: 5 });
    expect(await api.get("/limited")).toEqual({ ok: true });
    expect(mockFetch).toHaveBeenCalledTimes(2);

    mockFetch.mockReset();
    mockFetch.mockResolvedValueOnce(new Response("<html>not json</html>", { status: 200 }));
    await expect(api.get("/html")).rejects.toThrow("Invalid JSON response from server");
  });
});
