import type { AiProvider } from "@paperclipai/shared";
import { unprocessable } from "../errors.js";

/** Fixed official provider endpoints; credentials are never sent to a caller-supplied URL or through a redirect. */
export const AI_API_KEY_PROBE_ENDPOINT_DEFAULTS = {
  anthropic: "https://api.anthropic.com/v1/models?limit=1",
  openai: "https://api.openai.com/v1/models",
  openrouter: "https://openrouter.ai/api/v1/key",
  xai: "https://api.x.ai/v1/models",
  google: "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1",
  deepseek: "https://api.deepseek.com/models",
  zhipu: "https://open.bigmodel.cn/api/paas/v4/models",
  moonshot: "https://api.moonshot.cn/v1/models",
  minimax: "https://api.minimax.chat/v1/models",
} as const;

const PROBE_ENDPOINT_OVERRIDE_ENV = "PAPERCLIP_AI_API_KEY_PROBE_ENDPOINTS";

/**
 * A deployment that cannot reach a provider's official host can point the
 * probe at an alternative HTTPS host through PAPERCLIP_AI_API_KEY_PROBE_ENDPOINTS
 * (a JSON map of provider to URL). Overrides come from the server environment
 * only, so keys are still never sent to a caller-supplied URL.
 */
export function resolveAiApiKeyProbeEndpoints(
  env: Record<string, string | undefined> = process.env,
): Record<keyof typeof AI_API_KEY_PROBE_ENDPOINT_DEFAULTS, string> {
  const endpoints: Record<keyof typeof AI_API_KEY_PROBE_ENDPOINT_DEFAULTS, string> = { ...AI_API_KEY_PROBE_ENDPOINT_DEFAULTS };
  const raw = env[PROBE_ENDPOINT_OVERRIDE_ENV]?.trim();
  if (!raw) return endpoints;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    console.warn(`${PROBE_ENDPOINT_OVERRIDE_ENV} is not valid JSON; using the official probe endpoints.`);
    return endpoints;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    console.warn(`${PROBE_ENDPOINT_OVERRIDE_ENV} is not a JSON object; using the official probe endpoints.`);
    return endpoints;
  }
  for (const [provider, value] of Object.entries(parsed)) {
    if (!(provider in AI_API_KEY_PROBE_ENDPOINT_DEFAULTS) || typeof value !== "string" || !/^https:\/\/\S+$/.test(value.trim())) {
      console.warn(`${PROBE_ENDPOINT_OVERRIDE_ENV} entry "${provider}" is not a known provider or HTTPS URL; keeping its official probe endpoint.`);
      continue;
    }
    endpoints[provider as keyof typeof AI_API_KEY_PROBE_ENDPOINT_DEFAULTS] = value.trim();
  }
  return endpoints;
}

export async function validateAiApiKey(
  provider: AiProvider,
  key: string,
  request: typeof fetch = fetch,
) {
  if (provider === "github") throw unprocessable("Copilot requires verification in the selected execution environment.", { code: "copilot_environment_required" });
  const endpoints = resolveAiApiKeyProbeEndpoints();
  let response: Response;
  try {
    response = await request(endpoints[provider], {
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers:
        provider === "google" ? { "x-goog-api-key": key } : provider === "anthropic"
          ? { "x-api-key": key, "anthropic-version": "2023-06-01" }
          : { Authorization: `Bearer ${key}` },
    });
  } catch {
    throw unprocessable("Could not verify the account. Try again.", { code: "ai_connection_verification_failed" });
  }
  await response.body?.cancel();
  if (!response.ok)
    throw unprocessable(
      response.status === 401 || response.status === 403
        ? "The provider rejected this API key."
        : "The provider could not verify this account. Try again.",
      { code: response.status === 401 || response.status === 403 ? "ai_connection_api_key_rejected" : "ai_connection_verification_failed" },
    );
}
