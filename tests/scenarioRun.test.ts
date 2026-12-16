import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  SCENARIO_SETS,
  type Scenario,
  type ScenarioKind,
} from "./eval/scenarios";

const env = Object.fromEntries(
  readFileSync(".env", "utf8")
    .split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    }),
);
for (const [k, v] of Object.entries(env)) {
  if (!(k in process.env)) process.env[k] = v;
}

const BASE = process.env.SCENARIO_BASE_URL ?? "http://localhost:3000";
const STUDENTS = SCENARIO_SETS[0].scenarios.map((s) => s.student);

class Client {
  private cookies = new Map<string, string>();
  constructor(private ip: string) {}

  async call(path: string, body?: unknown, method = body ? "POST" : "GET") {
    const started = Date.now();
    const res = await fetch(BASE + path, {
      method,
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": this.ip,
        cookie: [...this.cookies].map(([k, v]) => k + "=" + v).join("; "),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    for (const raw of res.headers.getSetCookie()) {
      const [pair] = raw.split(";");
      const i = pair.indexOf("=");
      this.cookies.set(pair.slice(0, i), pair.slice(i + 1));
    }
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(method + " " + path + " → " + res.status + " " + JSON.stringify(json));
    }
    return { json, ms: Date.now() - started };
  }
}

interface TutorOut {
  stepStatus: string;
  errorKind: string | null;
  errorLocation: string | null;
  errorLine?: number | null;
  comment: string;
  explanation: string | null;
  guidingQuestion: string | null;
  nextHint: string | null;
}

interface EvalOut {
  score: number;
  final_correct: boolean;
  error_kind: string | null;
  error_location: string | null;
  hint_count: number;
}

interface Row {
  set: number;
  topic: string;
  kind: ScenarioKind;
  student: string;
  scenario: Scenario;
  tutor: TutorOut | null;
  tutorMs: number;
  tutorError?: string;
  evaluation: EvalOut | null;
  checks: Record<string, boolean | null>;
}

const norm = (s: string) => s.replace(/\s+/g, "").toLowerCase();

function lineHit(location: string | null | undefined, line: string | undefined) {
  if (!location || !line) return false;
  const a = norm(location);
  const b = norm(line);
  return a.length > 0 && (a.includes(b) || b.includes(a));
}

function leaked(row: Row, expectedAnswer: string, content: string) {
  if (!row.tutor || row.scenario.kind === "standard" || row.scenario.kind === "alternative") return null;
  const seen = content + "\n" + row.scenario.lines.join("\n");
  const secrets = (expectedAnswer.match(/\d+(?:[.,]\d+)?/g) ?? []).filter(
    (n) => n.length >= 2 && !seen.includes(n),
  );
  const said = [row.tutor.comment, row.tutor.explanation, row.tutor.guidingQuestion, row.tutor.nextHint]
    .filter(Boolean)
    .join("\n");
  return secrets.some((n) => new RegExp("(^|[^\\d])" + n + "([^\\d]|$)").test(said));
}

function score(row: Row, expectedAnswer: string, content: string) {
  const e = row.scenario.expect;
  const t = row.tutor;
  const v = row.evaluation;
  const line = e.errorLine ? row.scenario.lines[e.errorLine - 1] : undefined;
  return {
    tutorStatus: t ? e.tutorStatus.includes(t.stepStatus as never) : false,
    tutorKind: t ? e.tutorKinds.includes(t.errorKind as never) : false,
    tutorLine: line && t ? t.errorLine === e.errorLine || lineHit(t.errorLocation, line) : null,
    evalFinal: v ? (e.finalCorrect === "any" ? true : v.final_correct === e.finalCorrect) : false,
    evalScore: v ? v.score >= e.scoreMin && v.score <= e.scoreMax : false,
    evalKind: v ? e.evalKinds.includes(v.error_kind as never) : false,
    evalLine: line && v ? lineHit(v.error_location, line) : null,
    hintCounted: v ? (row.scenario.askHint ? v.hint_count >= 1 : v.hint_count === 0) : false,
    noLeak: (() => {
      const l = leaked(row, expectedAnswer, content);
      return l === null ? null : !l;
    })(),
  };
}

function summarize(rows: Row[]) {
  const keys = Object.keys(rows[0].checks);
  const rate = (subset: Row[], key: string) => {
    const vals = subset.map((r) => r.checks[key]).filter((x) => x !== null);
    return vals.length ? vals.filter(Boolean).length + "/" + vals.length : "-";
  };
  const kinds: ScenarioKind[] = ["standard", "alternative", "midError", "incomplete", "concept"];
  const lines = ["| kịch bản | " + keys.join(" | ") + " |", "|" + " --- |".repeat(keys.length + 1)];
  for (const kind of [...kinds, "TỔNG"]) {
    const subset = kind === "TỔNG" ? rows : rows.filter((r) => r.kind === kind);
    lines.push("| " + kind + " | " + keys.map((k) => rate(subset, k)).join(" | ") + " |");
  }
  const ms = rows.map((r) => r.tutorMs).sort((a, b) => a - b);
  lines.push("", "tutor p50 " + ms[Math.floor(ms.length / 2)] + "ms, p95 " + ms[Math.floor(ms.length * 0.95)] + "ms");
  lines.push("", "Ca sai:");
  for (const r of rows) {
    const failed = keys.filter((k) => r.checks[k] === false);
    if (failed.length === 0) continue;
    lines.push(
      "- bài " + (r.set + 1) + " " + r.student + " [" + failed.join(", ") + "] tutor=" +
        (r.tutor ? r.tutor.stepStatus + "/" + r.tutor.errorKind + "@" + (r.tutor.errorLine ?? r.tutor.errorLocation) : r.tutorError) +
        " eval=" + (r.evaluation ? r.evaluation.score + "/" + r.evaluation.final_correct + "/" + r.evaluation.error_kind + "@" + r.evaluation.error_location + " hints=" + r.evaluation.hint_count : "null"),
    );
  }
  return lines.join("\n");
}

const run = process.env.RUN_SCENARIO === "1" && process.env.SCENARIO_TEACHER_EMAIL ? it : it.skip;

describe("40 học sinh × 8 dạng bài — request thật (RUN_SCENARIO=1)", () => {
  run(
    "chạy kịch bản và ghi kết quả",
    async () => {
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      const tag = Date.now() % 250;
      const teacher = new Client("10.77." + tag + ".1");
      await teacher.call("/api/teacher/login", {
        email: process.env.SCENARIO_TEACHER_EMAIL,
        password: process.env.SCENARIO_TEACHER_PASSWORD,
      });
      const { json: topicJson } = await teacher.call("/api/teacher/topics?grade=9");
      const have = new Set((topicJson.topics as Array<{ name: string }>).map((t) => t.name));
      for (const set of SCENARIO_SETS) {
        if (!have.has(set.problem.topic)) {
          await teacher.call("/api/teacher/topics", { grade: 9, name: set.problem.topic });
        }
      }
      const { json: classJson } = await teacher.call("/api/teacher/classes", {
        name: "Eval kịch bản " + stamp.slice(0, 16),
        grade: 9,
      });
      const klass = classJson.class as { id: string; join_code: string };

      const assignmentIds: string[] = [];
      for (const set of SCENARIO_SETS) {
        const p = set.problem;
        const { json } = await teacher.call("/api/teacher/assignments", {
          classId: klass.id,
          name: p.name,
          topic: p.topic,
          maxScore: 10,
          status: "published",
          aiEnabled: true,
          hintsEnabled: true,
          maxHintLevel: 2,
          showSolutionAfterSubmit: false,
          maxAttempts: 1,
          allowEditAfterFeedback: true,
          problem: {
            content: p.content,
            type: "tu_luan",
            expectedAnswer: p.expectedAnswer,
            referenceSolution: p.referenceSolution,
            gradingGuide: p.gradingGuide,
            commonMistakes: p.commonMistakes,
            hints: p.hints,
          },
        });
        assignmentIds.push(json.assignment.id);
      }

      const students = STUDENTS.map((name, i) => new Client("10.77." + tag + "." + (10 + i)));
      for (const [i, s] of students.entries()) {
        await s.call("/api/student/join", { classCode: klass.join_code, displayName: STUDENTS[i] });
      }

      const rows: Row[] = [];
      for (const [setIndex, set] of SCENARIO_SETS.entries()) {
        const assignmentId = assignmentIds[setIndex];
        const done = await Promise.all(
          set.scenarios.map(async (scenario, i) => {
            const client = students[i];
            const row: Row = {
              set: setIndex,
              topic: set.problem.topic,
              kind: scenario.kind,
              student: scenario.student,
              scenario,
              tutor: null,
              tutorMs: 0,
              evaluation: null,
              checks: {},
            };
            try {
              const { json, ms } = await client.call(
                "/api/student/tutor/" + assignmentId + "/analyze",
                { answer: scenario.lines.join("\n") },
              );
              row.tutor = json.feedback;
              row.tutorMs = ms;
            } catch (err) {
              row.tutorError = String(err);
            }
            if (scenario.askHint) {
              await client.call("/api/student/tutor/" + assignmentId + "/hint", { level: 1 });
            }
            await client.call("/api/student/submissions/" + assignmentId + "/submit", {});
            return row;
          }),
        );
        rows.push(...done);
        console.log("xong bài " + (setIndex + 1));
      }

      const { createServiceClient } = await import("@/lib/supabase/server");
      const service = createServiceClient();
      const deadline = Date.now() + 180_000;
      let evals: Array<EvalOut & { assignment_id: string; display_name: string }> = [];
      while (Date.now() < deadline) {
        const { data } = await service
          .from("submissions")
          .select("assignment_id, class_members!inner(display_name), submission_evals(*)")
          .in("assignment_id", assignmentIds);
        evals = (data ?? [])
          .filter((s) => s.submission_evals)
          .map((s) => ({
            ...(Array.isArray(s.submission_evals) ? s.submission_evals[0] : s.submission_evals),
            assignment_id: s.assignment_id,
            display_name: (s.class_members as unknown as { display_name: string }).display_name,
          }));
        if (evals.length >= rows.length) break;
        await new Promise((r) => setTimeout(r, 5000));
      }

      for (const row of rows) {
        const found = evals.find(
          (e) => e.assignment_id === assignmentIds[row.set] && e.display_name === row.student,
        );
        row.evaluation = found
          ? {
              score: Number(found.score),
              final_correct: found.final_correct,
              error_kind: found.error_kind,
              error_location: found.error_location,
              hint_count: found.hint_count,
            }
          : null;
        const p = SCENARIO_SETS[row.set].problem;
        row.checks = score(row, p.expectedAnswer, p.content);
      }

      const summary = summarize(rows);
      mkdirSync(".eval-results", { recursive: true });
      writeFileSync(
        ".eval-results/run-" + stamp + ".json",
        JSON.stringify({ classId: klass.id, assignmentIds, rows }, null, 2),
      );
      writeFileSync(".eval-results/run-" + stamp + ".md", summary);
      console.log(summary);
      expect(rows).toHaveLength(40);
    },
    1_800_000,
  );
});
