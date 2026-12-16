export function trackOpenAIUsage(modelPrefix = "") {
  const usage = { calls: 0, input: 0, cached: 0, output: 0 };
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (...args: Parameters<typeof fetch>) => {
    const res = await realFetch(...args);
    if (String(args[0]).includes("api.openai.com")) {
      const data = await res.clone().json().catch(() => null);
      const u = data?.usage;
      if (u && String(data.model ?? "").startsWith(modelPrefix)) {
        usage.calls += 1;
        usage.input += u.prompt_tokens ?? 0;
        usage.cached += u.prompt_tokens_details?.cached_tokens ?? 0;
        usage.output += u.completion_tokens ?? 0;
      }
    }
    return res;
  }) as typeof fetch;
  return usage;
}
