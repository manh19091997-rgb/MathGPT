import type { TutorFeedback } from "@/lib/ai/adapter";
import { applyMissingConclusion } from "@/lib/ai/feedback";
import { congruenceNote } from "@/lib/math/congruence";
import { inequalityNotes } from "@/lib/math/inequality";
import { evaluateArithmetic, rEqual } from "@/lib/math/parser";
import { analyzeAnswerText, verificationNotes } from "@/lib/math/verify";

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
  return checked.errorKind === "INCOMPLETE"
    ? [`Bài CHƯA HOÀN THÀNH — KHÔNG được nói em đã xong: ${checked.comment}`]
    : [];
}

function evaluate(part: string): ReturnType<typeof evaluateArithmetic> {
  const plain = evaluateArithmetic(part);
  if (!/\d\.\d/.test(part)) return plain;
  return evaluateArithmetic(part.replace(/(\d)\.(\d)/g, "$1*$2")) ?? plain;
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
        `Dòng ${index + 1}: ĐÚNG — các phép tính số trong dòng đều đúng.`,
      );
    }
  });
  return notes;
}

export function lineFacts(lines: string[], problem: string): string[] {
  const congruence = congruenceNote(lines);
  return [
    ...verificationNotes(lines, problem),
    ...arithmeticChainNotes(lines),
    ...inequalityNotes(lines, problem),
    ...(congruence ? [congruence] : unfinishedNotes(lines, problem)),
  ];
}
