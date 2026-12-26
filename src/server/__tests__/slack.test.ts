import { describe, it, expect, vi, afterEach } from "vitest";
import dns from "node:dns/promises";
import { isValidSlackWebhookUrl, sendSlackWebhook } from "../slack.js";

describe("isValidSlackWebhookUrl", () => {
  it("accepts valid Slack Incoming Webhook URLs", () => {
    expect(isValidSlackWebhookUrl("https://hooks.slack.com/services/T00/B00/XXXX")).toBe(true);
  });

  it("rejects non-HTTPS, non-Slack hosts, or missing /services/ path", () => {
    expect(isValidSlackWebhookUrl("http://hooks.slack.com/services/T00/B00/XXXX")).toBe(false);
    expect(isValidSlackWebhookUrl("https://hooks.slack.com/other/123")).toBe(false);
    expect(isValidSlackWebhookUrl("https://hooks.slack.com/services/")).toBe(false);
    expect(isValidSlackWebhookUrl("https://evil.com/services/T00/B00/XXXX")).toBe(false);
    expect(isValidSlackWebhookUrl("not-a-url")).toBe(false);
  });
});

describe("sendSlackWebhook", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("rejects invalid webhook URLs without making network requests", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    await expect(sendSlackWebhook("https://evil.com/hook", { text: "hi" })).rejects.toThrow(
      "ERR_INVALID_SLACK_WEBHOOK_URL",
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("dispatches POST via safeFetch with redirects disabled", async () => {
    vi.spyOn(dns, "lookup").mockResolvedValue([{ address: "34.234.10.10", family: 4 }] as never);
    const fetchSpy = vi.fn().mockResolvedValue(new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", fetchSpy);

    const res = await sendSlackWebhook("https://hooks.slack.com/services/T1/B1/SECRET", {
      text: "Hello Slack",
    });
    expect(res.status).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [, init] = fetchSpy.mock.calls[0]!;
    expect(init.method).toBe("POST");
    expect(init.redirect).toBe("manual");
    expect(init.body).toBe('{"text":"Hello Slack"}');
  });
});
