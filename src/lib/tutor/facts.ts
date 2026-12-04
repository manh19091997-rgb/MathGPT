import type { TutorFeedback } from "@/lib/ai/adapter";
import { applyMissingConclusion } from "@/lib/ai/feedback";
import { congruenceNote } from "@/lib/math/congruence";
import { inequalityNotes } from "@/lib/math/inequality";
import {
  evaluateArithmetic,
  parseLinear,
  rAdd,
  rEqual,
  rMul,
} from "@/lib/math/parser";
import {
  analyzeAnswerText,
  readDotAsProduct,
  verificationNotes,
} from "@/lib/math/verify";

const ASSUMED_CORRECT: TutorFeedback = {
  stepStatus: "CORRECT",
  errorKind: null,
  comment: "",
  errorLocation: null,
  explanation: null,
  guidingQuestion: null,
  nextHint: null,
  verificationStatus: "unverified",
};

function unfinishedNotes(lines: string[], problem: string): string[] {
  if (lines.length === 0) return [];
  const { verification } = analyzeAnswerText(lines.join("\n"), problem);
  if (verification.definiteError) return [];
  const checked = applyMissingConclusion(
    ASSUMED_CORRECT,
    verification,
    lines,
    problem,
  );
  if (checked.errorKind === "INCOMPLETE") {
    return [
      `Bài CHƯA HOÀN THÀNH — KHÔNG được nói em đã xong: ${checked.comment}`,
    ];
  }
  return verification.status === "verified" &&
    verification.method === "equation_transformation"
    ? ["Đáp số cuối ĐÚNG và đã nêu rõ — KHÔNG được bắt thiếu kết luận."]
    : [];
}

function evaluate(part: string): ReturnType<typeof evaluateArithmetic> {
  const plain = evaluateArithmetic(part);
  const product = readDotAsProduct(part);
  return product === null ? plain : (evaluateArithmetic(product) ?? plain);
}

function arithmeticChainNotes(lines: string[]): string[] {
  const notes: string[] = [];
  lines.forEach((line, index) => {
    const parts = line.replace(/\$/g, "").split("=");
    if (parts.length < 3) return;
    let checked = 0;
    for (let i = 0; i + 1 < parts.length; i++) {
      const left = evaluate(parts[i]);
      const right = evaluate(parts[i + 1]);
      if (!left || !right) continue;
      if (!rEqual(left, right)) {
        notes.push(
          `Dòng ${index + 1}: SAI — phép tính "${parts[i].trim()} = ${parts[i + 1].trim()}" không đúng.`,
        );
        return;
      }
      checked++;
    }
    if (checked > 0) {
      notes.push(
        `Dòng ${index + 1}: số học đúng (cộng trừ nhân chia ra đúng kết quả) — máy CHƯA kiểm công thức hay bản chất, công thức sai thì vẫn là lỗi dòng này.`,
      );
    }
  });
  return notes;
}

const FUNCTION_RULE = /\b([a-wyz])\s*=\s*([^.,;:=]*x[^.,;:=]*)/;
const X_VALUE = /\bx\s*=\s*(-?\d+(?:,\d+)?)/;

function substitutionNotes(lines: string[], problem: string): string[] {
  const rule = problem.match(FUNCTION_RULE);
  const x = problem.match(X_VALUE);
  if (!rule || !x) return [];
  const expr = parseLinear(rule[2]);
  const at = evaluateArithmetic(x[1].replace(",", "."));
  if (!expr || !at) return [];
  const value = rAdd(rMul(expr.a, at), expr.b);
  const name = rule[1];
  const notes: string[] = [];
  lines.forEach((line, index) => {
    const [left, ...rights] = line.replace(/\$/g, "").split("=");
    if (left.trim() !== name || rights.length === 0) return;
    const values = rights.map(evaluate);
    if (values.every((v) => v && rEqual(v, value))) {
      notes.push(
        `Dòng ${index + 1}: ĐÚNG — thay giá trị vào hàm số và tính đúng.`,
      );
    }
  });
  return notes;
}

export function lineFacts(lines: string[], problem: string): string[] {
  const congruence = congruenceNote(lines);
  return [
    ...verificationNotes(lines, problem),
    ...substitutionNotes(lines, problem),
    ...arithmeticChainNotes(lines),
    ...inequalityNotes(lines, problem),
    ...(congruence ? [congruence] : unfinishedNotes(lines, problem)),
  ];
}
