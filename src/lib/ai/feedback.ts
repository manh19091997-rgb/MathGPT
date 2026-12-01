import { z } from "zod";

import type { VerificationOutcome } from "@/lib/math/verify.ts";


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
            : verification.method === "arithmetic"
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
      feedback.errorKind === "INCOMPLETE";

    if (feedback.stepStatus === "INCORRECT" || !presentationOnly) {
      return {
        ...feedback,
        stepStatus: "CORRECT",
        errorKind: null,
        errorLocation: null,
        explanation: null,
        guidingQuestion: null,
        nextHint: null,
        comment: `Bài làm của em đúng rồi nhé! ${verification.detail}`,
        verificationStatus: "verified",
      };
    }

    return {
      ...feedback,
      stepStatus: "PARTIALLY_CORRECT",
      verificationStatus: "verified",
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

const PART_LABEL = /(?:phần\s+đúng|phần\s+sai|nguyên nhân)/i;

export function ensureExplanationLines(
  feedback: TutorFeedback,
): TutorFeedback {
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
