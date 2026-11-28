import { z } from "zod";

import type { VerificationOutcome } from "@/lib/math/verify.ts";

/**
 * Kiểu dữ liệu và logic phản hồi của gia sư — module thuần (không phụ
 * thuộc môi trường máy chủ) để kiểm thử được bằng Vitest.
 */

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

/** Phản hồi của gia sư AI cho một bước giải (Phần VII.4). */
export const tutorFeedbackSchema = z.object({
  stepStatus: z.enum(TUTOR_STEP_STATUSES),
  errorKind: z.enum(TUTOR_ERROR_KINDS).nullable(),
  comment: z.string(),
  errorLocation: z.string().nullable(),
  explanation: z.string().nullable(),
  guidingQuestion: z.string().nullable(),
  nextHint: z.string().nullable(),
  verificationStatus: z.enum(["verified", "partial", "unverified"]),
});

export type TutorFeedback = z.infer<typeof tutorFeedbackSchema>;

/**
 * Phản hồi dự phòng khi AI chưa được cấu hình hoặc gặp lỗi:
 * chỉ dùng kết quả kiểm chứng toán học, không bịa thêm.
 */
export function buildFallbackFeedback(
  verification: VerificationOutcome,
): TutorFeedback {
  const base: TutorFeedback = {
    stepStatus: "NOT_VERIFIED",
    errorKind: null,
    comment: verification.detail,
    errorLocation: null,
    explanation: null,
    guidingQuestion: null,
    nextHint: null,
    verificationStatus: verification.status,
  };

  if (verification.status === "verified") {
    return {
      ...base,
      stepStatus: "CORRECT",
      comment: `Bước này đúng. ${verification.detail}`,
    };
  }

  if (verification.status === "unverified") {
    const detail = verification.detail;
    const looksWrong =
      detail.includes("KHÔNG") || detail.includes("chưa đúng") || detail.includes("không bằng nhau");
    if (looksWrong) {
      return {
        ...base,
        stepStatus: "INCORRECT",
        errorKind:
          verification.method === "equation_transformation"
            ? "ALGEBRA_ERROR"
            : verification.method === "arithmetic"
              ? "CALCULATION_ERROR"
              : "METHOD_ERROR",
        errorLocation: "Bước hiện tại",
        explanation: detail,
        guidingQuestion:
          "Em thử kiểm tra lại xem phép biến đổi ở bước này có giữ nguyên giá trị hai vế không nhé?",
      };
    }
  }

  return base;
}

/**
 * Chốt chặn an toàn: kết quả kiểm chứng toán học LUÔN thắng AI.
 * - Kiểm chứng xác nhận ĐÚNG → không được đánh giá SAI
 *   (có thể giữ "đúng một phần" nếu AI nhận xét về cách trình bày).
 * - Kiểm chứng phát hiện lỗi rõ ràng → không được đánh giá ĐÚNG.
 */
export function reconcileFeedback(
  feedback: TutorFeedback,
  verification: VerificationOutcome,
): TutorFeedback {
  const detail = verification.detail;
  const definiteError =
    detail.includes("KHÔNG giữ nguyên nghiệm") ||
    detail.includes("hai vế KHÔNG bằng nhau") ||
    detail.includes("Phép tính chưa đúng");

  if (verification.status === "verified" && feedback.stepStatus === "INCORRECT") {
    // AI chấm oan — thay toàn bộ phản hồi bằng kết luận đúng.
    return {
      ...feedback,
      stepStatus: "CORRECT",
      errorKind: null,
      errorLocation: null,
      explanation: null,
      guidingQuestion: null,
      nextHint: null,
      comment: `Bước này của em đúng rồi nhé! ${verification.detail}`,
      verificationStatus: "verified",
    };
  }

  if (definiteError && feedback.stepStatus === "CORRECT") {
    return {
      ...feedback,
      stepStatus: "INCORRECT",
      errorKind: feedback.errorKind ?? "ALGEBRA_ERROR",
      errorLocation: feedback.errorLocation ?? "Bước hiện tại",
      explanation: detail,
      verificationStatus: "unverified",
    };
  }

  // Đồng bộ trạng thái kiểm chứng trong phản hồi.
  return {
    ...feedback,
    verificationStatus: verification.status,
  };
}
