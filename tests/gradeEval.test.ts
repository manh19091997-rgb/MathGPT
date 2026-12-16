import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

import { evaluateAnswer } from "@/lib/ai/evalGrader";

import { SCENARIO_SETS } from "./eval/scenarios";
import { trackOpenAIUsage } from "./eval/usage";

vi.mock("@/lib/ai/openaiParams", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai/openaiParams")>()),
  DEFAULT_OPENAI_MODEL: process.env.EVAL_MODEL || "gpt-5.6-luna",
}));

try {
  for (const line of readFileSync(".env", "utf8").split(/\r?\n/)) {
    const i = line.indexOf("=");
    if (i < 1 || line.startsWith("#")) continue;
    const key = line.slice(0, i).trim();
    if (!(key in process.env)) process.env[key] = line.slice(i + 1).trim();
  }
} catch {}

const enabled =
  process.env.RUN_AI_EVAL === "1" && Boolean(process.env.OPENAI_API_KEY);
const RUNS = Number(process.env.EVAL_RUNS ?? 1);
const usage = trackOpenAIUsage();

describe.skipIf(!enabled)("eval chấm bài nộp theo kịch bản (RUN_AI_EVAL=1)", () => {
  it("40 bài × RUNS lần, ghi test-results/", async () => {
    const jobs = Array.from({ length: RUNS }, () =>
      SCENARIO_SETS.flatMap((set, i) =>
        set.scenarios.map((s) => ({ set, s, id: "scenario-" + (i + 1) + "-" + s.kind })),
      ),
    ).flat();
    const results = await Promise.all(
      jobs.map(async ({ set, s, id }) => {
        const p = set.problem;
        const v = await evaluateAnswer(
          {
            content: p.content,
            expected_answer: p.expectedAnswer,
            common_mistakes: p.commonMistakes,
            reference_solution: p.referenceSolution,
            grading_guide: p.gradingGuide,
          },
          s.lines.join("\n"),
        );
        const e = s.expect;
        const finalOk = e.finalCorrect === "any" || v.final_correct === e.finalCorrect;
        const scoreOk = v.score >= e.scoreMin && v.score <= e.scoreMax;
        const kindOk = e.evalKinds.includes(v.error_kind as never);
        return { id, finalOk, scoreOk, kindOk, ...v };
      }),
    );
    const rate = (k: "finalOk" | "scoreOk" | "kindOk") =>
      Math.round((results.filter((r) => r[k]).length / results.length) * 100) / 100;
    const model = process.env.EVAL_MODEL || "gpt-5.6-luna";
    const summary = { model, cases: results.length, final: rate("finalOk"), score: rate("scoreOk"), kind: rate("kindOk"), usage };
    const failures = results.filter((r) => !r.finalOk || !r.scoreOk || !r.kindOk);
    mkdirSync("test-results", { recursive: true });
    writeFileSync(
      "test-results/grade-eval-" + model.replace(/[^\w.-]/g, "_") + ".json",
      JSON.stringify({ summary, failures }, null, 2),
    );
    expect(summary.final).toBeGreaterThanOrEqual(0.9);
  }, 600_000);
});
