import { safeFetch } from "./security.js";

/**
 * Validate that a URL is an HTTPS Slack Incoming Webhook endpoint (`https://hooks.slack.com/services/...`).
 */
export function isValidSlackWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return (
      parsed.protocol === "https:" &&
      parsed.hostname === "hooks.slack.com" &&
      parsed.pathname.startsWith("/services/") &&
      parsed.pathname.length > "/services/".length
    );
  } catch {
    return false;
  }
}

export interface SendSlackWebhookOptions {
  /** Timeout in milliseconds (default: 10000) */
  timeoutMs?: number;
}

/**
 * Send a JSON payload to a validated Slack Incoming Webhook URL using SSRF-hardened `safeFetch`
 * with redirects disabled (`maxRedirects: 0`).
 */
export async function sendSlackWebhook(
  webhookUrl: string,
  payload: Record<string, unknown>,
  options: SendSlackWebhookOptions = {},
): Promise<Response> {
  const trimmed = webhookUrl.trim();
  if (!isValidSlackWebhookUrl(trimmed)) {
    throw new Error("ERR_INVALID_SLACK_WEBHOOK_URL");
  }

  return safeFetch(trimmed, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    maxRedirects: 0,
    timeoutMs: options.timeoutMs ?? 10_000,
  });
}
