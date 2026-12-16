export const DEFAULT_OPENAI_MODEL = "gpt-5.6-luna";

export type ReasoningEffort = "none" | "low" | "medium";

export const SOLUTION_MODEL = DEFAULT_OPENAI_MODEL;
export const SOLUTION_REASONING: ReasoningEffort = "medium";

export function samplingParams(
  model: string,
  temperature: number,
  maxTokens: number,
  reasoningEffort: ReasoningEffort = "none",
) {
  return model.startsWith("gpt-5")
    ? { max_completion_tokens: maxTokens, reasoning_effort: reasoningEffort }
    : { temperature, max_tokens: maxTokens };
}
