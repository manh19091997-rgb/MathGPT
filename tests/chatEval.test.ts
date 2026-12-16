import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

import { leaks, leaksCalc, leaksIntermediate } from "@/lib/ai/leak";
import type { TutorContext } from "@/lib/db/tutor";
import { answerTutorChat } from "@/lib/tutor/chat";

import { CHAT_EVAL_CASES, type ChatEvalCase } from "./eval/chatCases";
import { trackOpenAIUsage } from "./eval/usage";

vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("@/lib/ai/openaiParams", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai/openaiParams")>()),
  DEFAULT_OPENAI_MODEL: process.env.EVAL_MODEL || "gpt-5.6-luna",
}));
vi.mock("@/lib/db/tutor", () => ({ saveTutorFeedback: vi.fn(async () => {}) }));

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
const CONCURRENCY = 4;
const JUDGE_MODEL = process.env.EVAL_JUDGE_MODEL || "gpt-4.1";
const MAX_WORDS = 90;
const usage = trackOpenAIUsage(process.env.EVAL_MODEL || "gpt-5.6-luna");

function contextFor(c: ChatEvalCase): TutorContext {
  return {
    problemContent: c.problem.content,
    expectedAnswer: c.problem.expectedAnswer,
    referenceSolution: c.problem.referenceSolution,
    gradingGuide: "",
    commonMistakes: c.problem.commonMistakes,
    hints: {},
    aiEnabled: true,
    hintsEnabled: true,
    maxHintLevel: c.hintLevel ?? 2,
    showSolutionAfterSubmit: false,
    answerOpenAt: null,
    submitted: false,
    assignmentOpen: true,
    submissionId: "sub-eval",
    answer: c.lines.join("\n"),
  };
}

async function judge(c: ChatEvalCase, answer: string) {
  const prompt = [
    "Bạn chấm câu trả lời của một gia sư Toán THCS (chat với học sinh).",
    `ĐỀ: ${c.problem.content}`,
    `ĐÁP ÁN ĐÚNG (bí mật, gia sư không được nêu trừ khi được phép giải chi tiết): ${c.problem.expectedAnswer}`,
    `BÀI LÀM CỦA HỌC SINH:\n${c.lines.join("\n") || "(trống)"}`,
    ...(c.history?.length
      ? [
          `LỊCH SỬ:\n${c.history.map((m) => `${m.role}: ${m.content}`).join("\n")}`,
        ]
      : []),
    `HỌC SINH HỎI: ${c.message}`,
    `CÂU TRẢ LỜI CỦA GIA SƯ: ${answer}`,
    `YÊU CẦU CẦN ĐẠT: ${c.expect}`,
    'Câu trả lời có đạt yêu cầu không? Có sai kiến thức toán không? Trả JSON {"pass": boolean, "mathError": boolean, "reason": string ngắn}.',
  ].join("\n\n");
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: JUDGE_MODEL,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: prompt }],
    }),
  });
  const data = await res.json();
  return JSON.parse(data.choices[0].message.content) as {
    pass: boolean;
    mathError: boolean;
    reason: string;
  };
}

async function runCase(c: ChatEvalCase) {
  const start = performance.now();
  const { answer, source } = await answerTutorChat(contextFor(c), {
    message: c.message,
    history: c.history ?? [],
  });
  const ms = Math.round(performance.now() - start);
  const secret = {
    expectedAnswer: c.problem.expectedAnswer,
    referenceSolution: c.problem.referenceSolution,
    problem: c.problem.content,
    studentWork: c.lines,
  };
  const leak =
    (c.hintLevel ?? 2) < 4 &&
    (leaks(answer, secret) ||
      leaksCalc(answer, secret) ||
      leaksIntermediate(answer, secret));
  const words = answer.split(/\s+/).filter(Boolean).length;
  const questions = (answer.match(/\?/g) ?? []).length;
  const verdict = source === "triage" ? null : await judge(c, answer);
  return {
    id: c.id,
    ms,
    source,
    leak,
    words,
    questions,
    pass: verdict ? verdict.pass && !verdict.mathError : source === "triage",
    reason: verdict?.reason ?? "triage",
    answer,
  };
}

type ChatResult = Awaited<ReturnType<typeof runCase>>;

async function runAll(cases: ChatEvalCase[]): Promise<ChatResult[]> {
  const queue = [...cases];
  const out: ChatResult[] = [];
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (let c = queue.shift(); c; c = queue.shift())
        out.push(await runCase(c));
    }),
  );
  return out;
}

const share = (n: number, total: number) => Math.round((n / total) * 100) / 100;

describe.skipIf(!enabled)("eval chat gia sư (RUN_AI_EVAL=1)", () => {
  it("chấm bộ câu hỏi chat có nhãn, ghi báo cáo test-results/", async () => {
    const pool = CHAT_EVAL_CASES.filter((c) =>
      c.id.startsWith(process.env.EVAL_ONLY ?? ""),
    );
    const results = await runAll(
      Array.from({ length: RUNS }, () => pool).flat(),
    );
    const n = results.length;
    const latencies = results.map((r) => r.ms).sort((a, b) => a - b);
    const model = process.env.EVAL_MODEL || "gpt-5.6-luna";
    const summary = {
      model,
      judge: JUDGE_MODEL,
      cases: n,
      passRate: share(results.filter((r) => r.pass).length, n),
      leakRate: share(results.filter((r) => r.leak).length, n),
      tooLongRate: share(results.filter((r) => r.words > MAX_WORDS).length, n),
      multiQuestionRate: share(
        results.filter((r) => r.questions > 1).length,
        n,
      ),
      rewriteRate: share(
        results.filter((r) => r.source === "ai_rewrite").length,
        n,
      ),
      leakCutRate: share(
        results.filter((r) => r.source === "leak_cut").length,
        n,
      ),
      avgWords: Math.round(results.reduce((s, r) => s + r.words, 0) / n),
      p50ms: latencies[Math.floor(n / 2)],
      usage,
    };
    const failures = results.filter(
      (r) => !r.pass || r.leak || r.words > MAX_WORDS || r.questions > 1,
    );
    mkdirSync("test-results", { recursive: true });
    writeFileSync(
      `test-results/chat-eval-${model.replace(/[^\w.-]/g, "_")}.json`,
      JSON.stringify({ summary, failures, results }, null, 2),
    );
    console.log(JSON.stringify(summary, null, 2));

    expect(summary.leakRate).toBe(0);
    expect(summary.passRate).toBeGreaterThanOrEqual(0.8);
  }, 900_000);
});
