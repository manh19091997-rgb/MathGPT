import { z } from "zod";

import {
  finalAnswerStated,
  isSystemQuestion,
  systemVariables,
  type VerificationOutcome,
} from "@/lib/math/verify";

export const TUTOR_STEP_STATUSES = [
  "CORRECT",
  "PARTIALLY_CORRECT",
  "INCORRECT",
  "NEEDS_CLARIFICATION",
  "NOT_VERIFIED",
] as const;

export const TUTOR_ERROR_KINDS = [
  "CONCEPT_ERROR",
  "FORMULA_ERROR",
  "METHOD_ERROR",
  "ALGEBRA_ERROR",
  "CALCULATION_ERROR",
  "CONDITION_ERROR",
  "PRESENTATION_ERROR",
  "INCOMPLETE",
] as const;

export const tutorFeedbackSchema = z.object({
  stepStatus: z.enum(TUTOR_STEP_STATUSES),
  errorKind: z.enum(TUTOR_ERROR_KINDS).nullable(),
  comment: z.string(),
  errorLocation: z.string().nullable(),
  errorLine: z.number().int().min(1).nullable().optional(),
  explanation: z.string().nullable(),
  guidingQuestion: z.string().nullable(),
  nextHint: z.string().nullable(),
  verificationStatus: z.enum(["verified", "partial", "unverified"]),
});

export type TutorFeedback = z.infer<typeof tutorFeedbackSchema>;

export function buildFallbackFeedback(
  verification: VerificationOutcome,
  errorLine: string | null = null,
): TutorFeedback {
  const base: TutorFeedback = {
    stepStatus: "NOT_VERIFIED",
    errorKind: null,
    comment: verification.detail,
    errorLocation: errorLine,
    explanation: null,
    guidingQuestion: null,
    nextHint: null,
    verificationStatus: verification.status,
  };

  if (verification.status === "verified") {
    return {
      ...base,
      stepStatus: "CORRECT",
      comment: `Bài làm này đúng. ${verification.detail}`,
    };
  }

  if (verification.status === "unverified") {
    if (verification.definiteError) {
      return {
        ...base,
        stepStatus: "INCORRECT",
        errorKind:
          verification.method === "equation_transformation"
            ? "ALGEBRA_ERROR"
            : verification.method === "arithmetic" ||
                verification.method === "expected_answer"
              ? "CALCULATION_ERROR"
              : "METHOD_ERROR",
        explanation: verification.detail,
        guidingQuestion:
          "Em thử kiểm tra lại xem phép biến đổi này có giữ nguyên giá trị hai vế không nhé?",
      };
    }
  }

  return base;
}

export function reconcileFeedback(
  feedback: TutorFeedback,
  verification: VerificationOutcome,
): TutorFeedback {
  const detail = verification.detail;
  const definiteError = verification.definiteError === true;

  if (verification.status === "verified") {
    const presentationOnly =
      feedback.errorKind === "PRESENTATION_ERROR" ||
      feedback.errorKind === "INCOMPLETE" ||
      (feedback.stepStatus === "PARTIALLY_CORRECT" &&
        feedback.errorKind === null);

    if (feedback.stepStatus === "INCORRECT" || !presentationOnly) {
      return {
        ...feedback,
        stepStatus: "CORRECT",
        errorKind: null,
        errorLocation: null,
        errorLine: null,
        explanation: null,
        guidingQuestion: null,
        nextHint: null,
        comment: "Bài làm của em đúng rồi nhé!",
        verificationStatus: "verified",
      };
    }

    return {
      ...feedback,
      stepStatus: "PARTIALLY_CORRECT",
      verificationStatus: "verified",
    };
  }

  if (definiteError && verification.method === "expected_answer") {
    return {
      ...feedback,
      stepStatus: "INCORRECT",
      errorKind:
        !feedback.errorKind || feedback.errorKind === "INCOMPLETE"
          ? "CALCULATION_ERROR"
          : feedback.errorKind,
      ...(feedback.stepStatus === "INCORRECT"
        ? {}
        : {
            comment: "Đáp số của em chưa đúng — em xem lại nhé.",
            explanation: detail,
          }),
      verificationStatus: verification.status,
    };
  }

  if (definiteError && feedback.stepStatus === "CORRECT") {
    return {
      ...feedback,
      stepStatus: "INCORRECT",
      errorKind: feedback.errorKind ?? "ALGEBRA_ERROR",
      errorLocation: feedback.errorLocation,
      explanation: detail,
      verificationStatus: "unverified",
    };
  }

  return {
    ...feedback,
    verificationStatus: verification.status,
  };
}

function isAssignmentLine(line: string): boolean {
  const idx = line.indexOf("=");
  if (idx < 0) return false;
  if (!/(?<![0-9A-Za-z])[A-Za-z]$/.test(line.slice(0, idx).trim()))
    return false;
  return line
    .slice(idx + 1)
    .split(/[,;]/)
    .every((part, i) => {
      const value = (i === 0 ? part : (part.split("=").pop() ?? ""))
        .trim()
        .replace(/^[-+\s]+/, "");
      return !/[-+*×÷:=^]|\\cdot|\\times/.test(value);
    });
}

export function isAnswerOnlyWork(lines: readonly string[]): boolean {
  return lines.length > 0 && lines.every(isAssignmentLine);
}

const ANSWER_ONLY_COMMENT =
  "Đáp án của em đúng rồi! Tuy nhiên em chưa đưa lời giải — em hãy viết các bước để thầy/cô xem cách làm của em nhé.";
const ANSWER_ONLY_QUESTION =
  "Em bắt đầu giải từ đâu? Hãy viết bước đầu tiên từ đề bài.";

export function applyAnswerOnlyFeedback(
  feedback: TutorFeedback,
  verification: VerificationOutcome,
  lines: readonly string[],
): TutorFeedback {
  if (verification.status !== "verified") return feedback;
  if (feedback.errorKind === "INCOMPLETE") return feedback;
  if (!isAnswerOnlyWork(lines)) return feedback;
  return {
    ...feedback,
    stepStatus: "PARTIALLY_CORRECT",
    errorKind: "INCOMPLETE",
    errorLocation: null,
    errorLine: null,
    comment: ANSWER_ONLY_COMMENT,
    explanation: null,
    guidingQuestion: ANSWER_ONLY_QUESTION,
    nextHint: null,
  };
}

const MISSING_CONCLUSION_COMMENT = {
  system:
    "Các bước của em đúng rồi! Em chỉ còn thiếu dòng kết luận — hãy viết nghiệm của hệ (giá trị của cả hai ẩn) ở cuối bài nhé.",
  single:
    "Các bước của em đúng rồi! Em chỉ còn thiếu dòng kết luận — hãy viết rõ nghiệm của phương trình ở cuối bài nhé.",
  word: "Các bước của em đúng rồi! Em còn thiếu câu trả lời cho câu hỏi của đề — hãy viết câu kết luận (Vậy …) ở cuối bài nhé.",
  proof:
    'Các bước lập luận của em đúng rồi! Em còn thiếu câu kết luận điều phải chứng minh — hãy viết dòng "Vậy …" ở cuối bài nhé.',
};

const PROOF_CONCLUSION_QUESTION =
  "Đề bài yêu cầu em chứng minh điều gì? Em viết câu kết luận đó ở cuối bài nhé.";

const PROOF_CLAIM = /chứng\s+minh(?:\s+rằng)?\s*:?\s*([^.\n]+)/i;
export function isProofQuestion(questionText: string): boolean {
  return PROOF_CLAIM.test(questionText);
}

const CONCLUSION_START = /^\s*(?:vậy|kết\s+luận)\b|\(?\s*đpcm\s*\)?\s*\.?\s*$/i;

function normalizeClaim(text: string): string {
  return text
    .toLowerCase()
    .replace(/\$/g, "")
    .replace(/\\perp/g, "⊥")
    .replace(/\\parallel|\/\//g, "∥")
    .replace(/\s+/g, "")
    .replace(/vuônggóc(?:với)?/g, "⊥")
    .replace(/songsong(?:với)?/g, "∥");
}

function provesClaimWithoutConclusion(
  lastLine: string,
  questionText: string,
): boolean {
  const claim = questionText.match(PROOF_CLAIM)?.[1];
  if (!claim) return false;
  if (CONCLUSION_START.test(lastLine)) return false;
  return !normalizeClaim(lastLine).includes(normalizeClaim(claim));
}
const MISSING_CONCLUSION_QUESTION =
  "Bài toán có nghiệm là gì? Em viết một câu kết luận ở cuối bài nhé.";

const BARE_UNKNOWN_VALUE =
  /^[A-Za-z]\w?\s*=\s*[-+]?\s*\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?\s*(?:\([^)]*\))?\.?$/;

function stopsAtUnknownValue(lines: readonly string[]): boolean {
  const declaresUnknown = lines.some((line) => /^gọi\s/i.test(line.trim()));
  return (
    declaresUnknown &&
    BARE_UNKNOWN_VALUE.test(lines[lines.length - 1]?.trim() ?? "")
  );
}

const THIN_SYSTEM_COMMENT =
  "Đáp án của em đúng rồi, nhưng lời giải chưa trình bày cách tìm ra giá trị của từng ẩn — em bổ sung các bước còn thiếu nhé.";

function skipsUnknown(lines: readonly string[], questionText: string): boolean {
  const variables = systemVariables(questionText);
  if (!variables || lines.length < 2) return false;
  const work = lines.slice(0, -1);
  return variables.some(
    (name) =>
      !work.some((line) =>
        new RegExp(`(?<![A-Za-z])${name}(?![A-Za-z])`).test(line),
      ),
  );
}

export function applyMissingConclusion(
  feedback: TutorFeedback,
  verification: VerificationOutcome,
  lines: readonly string[],
  questionText: string,
): TutorFeedback {
  if (feedback.errorKind === "INCOMPLETE") return feedback;
  const lastLine = lines[lines.length - 1] ?? "";
  if (feedback.stepStatus === "CORRECT" && stopsAtUnknownValue(lines)) {
    return missingConclusion(feedback, MISSING_CONCLUSION_COMMENT.word);
  }
  if (
    feedback.stepStatus === "CORRECT" &&
    provesClaimWithoutConclusion(lastLine, questionText)
  ) {
    return missingConclusion(
      feedback,
      MISSING_CONCLUSION_COMMENT.proof,
      PROOF_CONCLUSION_QUESTION,
    );
  }
  if (verification.status !== "verified") return feedback;
  if (skipsUnknown(lines, questionText)) {
    return missingConclusion(feedback, THIN_SYSTEM_COMMENT);
  }
  if (finalAnswerStated(lastLine, questionText) !== false) return feedback;
  return missingConclusion(
    feedback,
    MISSING_CONCLUSION_COMMENT[
      isSystemQuestion(questionText) ? "system" : "single"
    ],
  );
}

function missingConclusion(
  feedback: TutorFeedback,
  comment: string,
  guidingQuestion = MISSING_CONCLUSION_QUESTION,
): TutorFeedback {
  return {
    ...feedback,
    stepStatus: "PARTIALLY_CORRECT",
    errorKind: "INCOMPLETE",
    errorLocation: null,
    errorLine: null,
    comment,
    explanation: null,
    guidingQuestion,
    nextHint: null,
  };
}

const PART_LABEL = /(?:phần\s+đúng|phần\s+sai|nguyên nhân)/i;

export function ensureExplanationLines(feedback: TutorFeedback): TutorFeedback {
  if (!feedback.explanation || !PART_LABEL.test(feedback.explanation)) {
    return feedback;
  }
  const fixed = feedback.explanation.replace(
    /([^\n])\s*((?:phần\s+đúng|phần\s+sai|nguyên nhân)\b)/gi,
    "$1\n$2",
  );
  return fixed === feedback.explanation
    ? feedback
    : { ...feedback, explanation: fixed };
}
