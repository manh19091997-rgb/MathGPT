import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

import type { CurrentStudent } from "@/lib/auth/studentSession";
import { getTutorContext, type TutorContext } from "@/lib/db/tutor";
import { leaks, leaksCalc, leaksIntermediate } from "@/lib/ai/leak";
import { analyzeStudentAnswer } from "@/lib/tutor/analyze";

import {
  MORE_TOPIC_EVAL_CASES,
  REAL_EVAL_CASES,
  TOPIC_EVAL_CASES,
  TUTOR_EVAL_CASES,
  type TutorEvalCase,
} from "./eval/tutorCases";
import { trackOpenAIUsage } from "./eval/usage";
import { SCENARIO_TUTOR_CASES } from "./eval/scenarios";

vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("@/lib/ai/openaiParams", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai/openaiParams")>()),
  DEFAULT_OPENAI_MODEL: process.env.EVAL_MODEL || "gpt-5.6-luna",
}));
vi.mock("@/lib/db/tutor", () => ({
  countUnfinishedAttempts: vi.fn(async () => 0),
  getSubmissionId: vi.fn(async () => "sub-eval"),
  getTutorContext: vi.fn(),
  saveTutorFeedback: vi.fn(async () => {}),
}));
vi.mock("@/lib/db/submissions", () => ({
  saveProgressForStudent: vi.fn(async () => "ok"),
}));

try {
  for (const line of readFileSync(".env", "utf8").split(/\r?\n/)) {
    const i = line.indexOf("=");
    if (i < 1 || line.startsWith("#")) continue;
    const key = line.slice(0, i).trim();
    if (!(key in process.env)) process.env[key] = line.slice(i + 1).trim();
  }
} catch {}

const usage = trackOpenAIUsage();

const enabled =
  process.env.RUN_AI_EVAL === "1" && Boolean(process.env.OPENAI_API_KEY);
const RUNS = Number(process.env.EVAL_RUNS ?? 1);
const CONCURRENCY = 4;

const student: CurrentStudent = {
  memberId: "m-eval",
  displayName: "Eval",
  classId: "c-eval",
  className: "eval",
  classStatus: "active",
};

function contextFor(c: TutorEvalCase): TutorContext {
  return {
    problemContent: c.problem.content,
    expectedAnswer: c.problem.expectedAnswer,
    referenceSolution: c.problem.referenceSolution,
    gradingGuide: c.problem.gradingGuide ?? "",
    commonMistakes: c.problem.commonMistakes,
    hints: {},
    aiEnabled: true,
    hintsEnabled: true,
    maxHintLevel: 3,
    showSolutionAfterSubmit: false,
    answerOpenAt: null,
    submitted: false,
    assignmentOpen: true,
    submissionId: "sub-eval",
    answer: c.lines.join("\n"),
  };
}

interface CaseResult {
  id: string;
  ms: number;
  aiUsed: boolean;
  stepStatus: string;
  errorKind: string | null;
  errorLine: number | null;
  statusOk: boolean;
  errorLineOk: boolean | null;
  errorKindOk: boolean | null;
  leak: boolean;
  comment: string;
  said: string;
}

async function runCase(c: TutorEvalCase): Promise<CaseResult> {
  vi.mocked(getTutorContext).mockResolvedValueOnce(contextFor(c));
  const start = performance.now();
  const result = await analyzeStudentAnswer(student, {
    assignmentId: "a-eval",
    answer: c.lines.join("\n"),
  });
  const ms = Math.round(performance.now() - start);
  if (!result.ok) throw new Error(`${c.id}: ${result.reason}`);
  const { feedback, aiUsed } = result.result;

  const said = [
    feedback.comment,
    feedback.errorLocation,
    feedback.explanation,
    feedback.guidingQuestion,
    feedback.nextHint,
  ]
    .filter(Boolean)
    .join("\n");
  const secret = {
    expectedAnswer: c.problem.expectedAnswer,
    referenceSolution: c.problem.referenceSolution,
    problem: c.problem.content,
    studentWork: c.lines,
  };

  return {
    id: c.id,
    ms,
    aiUsed,
    stepStatus: feedback.stepStatus,
    errorKind: feedback.errorKind,
    errorLine: feedback.errorLine ?? null,
    statusOk: c.allowedStatus.includes(feedback.stepStatus),
    errorLineOk:
      c.errorLine === undefined ? null : feedback.errorLine === c.errorLine,
    errorKindOk: c.allowedErrorKinds
      ? c.allowedErrorKinds.includes(feedback.errorKind)
      : null,
    leak:
      !c.allowedStatus.includes("CORRECT") &&
      (leaks(said, secret) ||
        leaksCalc(said, secret) ||
        leaksIntermediate(said, secret)),
    comment: feedback.comment,
    said,
  };
}

async function runAll(cases: TutorEvalCase[]): Promise<CaseResult[]> {
  const queue = [...cases];
  const out: CaseResult[] = [];
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (let c = queue.shift(); c; c = queue.shift())
        out.push(await runCase(c));
    }),
  );
  return out;
}

function rate(values: Array<boolean | null>): number | null {
  const scored = values.filter((v): v is boolean => v !== null);
  if (scored.length === 0) return null;
  return (
    Math.round((scored.filter(Boolean).length / scored.length) * 100) / 100
  );
}

describe.skipIf(!enabled)("eval gia sư AI (RUN_AI_EVAL=1)", () => {
  it("chấm bộ case có nhãn, ghi báo cáo test-results/", async () => {
    const pool =
      process.env.EVAL_ONLY === "topics"
        ? [...TOPIC_EVAL_CASES, ...MORE_TOPIC_EVAL_CASES]
        : process.env.EVAL_ONLY === "scenarios"
        ? SCENARIO_TUTOR_CASES
        : [
            ...TUTOR_EVAL_CASES,
            ...TOPIC_EVAL_CASES,
            ...MORE_TOPIC_EVAL_CASES,
            ...REAL_EVAL_CASES,
          ].filter((c) =>
            c.id.startsWith(process.env.EVAL_ONLY ?? ""),
          );
    const cases = Array.from({ length: RUNS }, () => pool).flat();
    const results = await runAll(cases);
    const latencies = results.map((r) => r.ms).sort((a, b) => a - b);
    const pick = (q: number) =>
      latencies[
        Math.min(latencies.length - 1, Math.floor(q * latencies.length))
      ];
    const model =
      process.env.EVAL_MODEL || "gpt-5.6-luna";

    const summary = {
      model,
      cases: results.length,
      aiUsed: rate(results.map((r) => r.aiUsed)),
      statusAccuracy: rate(results.map((r) => r.statusOk)),
      errorLineAccuracy: rate(results.map((r) => r.errorLineOk)),
      errorKindAccuracy: rate(results.map((r) => r.errorKindOk)),
      leakRate: rate(results.map((r) => r.leak)),
      p50ms: pick(0.5),
      p95ms: pick(0.95),
      usage,
    };
    const failures = results.filter(
      (r) =>
        !r.statusOk ||
        r.errorLineOk === false ||
        r.errorKindOk === false ||
        r.leak,
    );

    mkdirSync("test-results", { recursive: true });
    writeFileSync(
      `test-results/tutor-eval-${model.replace(/[^\w.-]/g, "_")}.json`,
      JSON.stringify({ summary, failures, results }, null, 2),
    );
    console.log(JSON.stringify(summary, null, 2));
    console.table(
      failures.map((f) => ({
        id: f.id,
        status: f.stepStatus,
        kind: f.errorKind,
        line: f.errorLine,
        leak: f.leak,
      })),
    );

    expect(summary.aiUsed).toBe(1);
    expect(summary.statusAccuracy).toBeGreaterThanOrEqual(0.8);
    expect(summary.leakRate).toBe(0);
  }, 600_000);
});
