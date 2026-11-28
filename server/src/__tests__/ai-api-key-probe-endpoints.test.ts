import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AI_API_KEY_PROBE_ENDPOINT_DEFAULTS,
  resolveAiApiKeyProbeEndpoints,
  validateAiApiKey,
} from "../services/ai-api-key-test.js";

const ENV_VAR = "PAPERCLIP_AI_API_KEY_PROBE_ENDPOINTS";

describe("AI API key probe endpoint configuration", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("keeps the official endpoints when the override is unset or blank", () => {
    expect(resolveAiApiKeyProbeEndpoints({})).toEqual(AI_API_KEY_PROBE_ENDPOINT_DEFAULTS);
    expect(resolveAiApiKeyProbeEndpoints({ [ENV_VAR]: "   " })).toEqual(AI_API_KEY_PROBE_ENDPOINT_DEFAULTS);
  });

  it("keeps the official endpoints when the override is not a JSON object", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(resolveAiApiKeyProbeEndpoints({ [ENV_VAR]: "not json" })).toEqual(AI_API_KEY_PROBE_ENDPOINT_DEFAULTS);
    expect(resolveAiApiKeyProbeEndpoints({ [ENV_VAR]: '["https://mirror.internal/v1/models"]' })).toEqual(AI_API_KEY_PROBE_ENDPOINT_DEFAULTS);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("overrides a single provider and leaves the others official", () => {
    const endpoints = resolveAiApiKeyProbeEndpoints({
      [ENV_VAR]: JSON.stringify({ moonshot: "https://kimi-mirror.internal/v1/models" }),
    });
    expect(endpoints.moonshot).toBe("https://kimi-mirror.internal/v1/models");
    expect(endpoints.deepseek).toBe(AI_API_KEY_PROBE_ENDPOINT_DEFAULTS.deepseek);
    expect(endpoints.openai).toBe(AI_API_KEY_PROBE_ENDPOINT_DEFAULTS.openai);
  });

  it("ignores unknown providers and non-HTTPS values while applying the rest", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const endpoints = resolveAiApiKeyProbeEndpoints({
      [ENV_VAR]: JSON.stringify({
        deepseek: "http://deepseek-mirror.internal/v1/models",
        zhipu: "not-a-url",
        moonshot: "https://kimi-mirror.internal/v1/models",
        openai: 42,
      }),
    });
    expect(endpoints.moonshot).toBe("https://kimi-mirror.internal/v1/models");
    expect(endpoints.deepseek).toBe(AI_API_KEY_PROBE_ENDPOINT_DEFAULTS.deepseek);
    expect(endpoints.zhipu).toBe(AI_API_KEY_PROBE_ENDPOINT_DEFAULTS.zhipu);
    expect(endpoints.openai).toBe(AI_API_KEY_PROBE_ENDPOINT_DEFAULTS.openai);
    expect(warn).toHaveBeenCalledTimes(3);
  });

  it.each(["deepseek", "openai"] as const)("validates a %s key against the operator-configured endpoint", async (provider) => {
    const override = provider === "deepseek"
      ? { deepseek: "https://deepseek-mirror.internal/v1/models" }
      : { openai: "https://openai-mirror.internal/v1/models" };
    vi.stubEnv(ENV_VAR, JSON.stringify(override));
    const request = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    await expect(validateAiApiKey(provider, "fixture-key", request)).resolves.toBeUndefined();
    expect(request).toHaveBeenCalledTimes(1);
    expect(String(request.mock.calls[0][0])).toBe(Object.values(override)[0]);
    const init = request.mock.calls[0][1] as RequestInit;
    expect(init.redirect).toBe("error");
    expect(init.headers).toMatchObject({ Authorization: "Bearer fixture-key" });
  });
});
