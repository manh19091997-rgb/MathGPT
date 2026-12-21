import { isAnswerOnlyWork, type TutorFeedback } from "@/lib/ai/feedback";
import { checkExpectedAnswer } from "@/lib/math/expected";
import type { AnswerAnalysis } from "@/lib/math/verify";

const UNCHECKED_STEPS_NOTES = {
  match: "Đáp số cuối khớp đáp án chuẩn — các bước phía trên máy CHƯA kiểm.",
  swapped:
    "Đáp số cuối đúng các giá trị nhưng gán KHÁC đáp án chuẩn (có thể đảo ẩn, hoặc em đặt ẩn khác) — xem cách em đặt ẩn rồi mới kết luận.",
  wrong:
    "Đáp số cuối khác đáp án chuẩn — nếu em đặt ẩn cùng đại lượng với đề hỏi thì đây là SAI.",
};

export function applyExpectedAnswer(
  analysis: AnswerAnalysis,
  expectedAnswer: string,
): AnswerAnalysis & { notes: string[]; askUnknownMeaning: boolean } {
  const unchanged = { ...analysis, notes: [], askUnknownMeaning: false };
  const { lines, verification } = analysis;
  if (verification.definiteError || verification.status === "verified") {
    return unchanged;
  }
  const check = checkExpectedAnswer(lines, expectedAnswer);
  if (!check) return unchanged;

  if (!isAnswerOnlyWork(lines)) {
    return { ...unchanged, notes: [UNCHECKED_STEPS_NOTES[check.kind]] };
  }

  if (check.kind === "match") {
    return {
      ...unchanged,
      verification: {
        method: "expected_answer",
        status: "verified",
        definiteError: false,
        detail: "Đáp số khớp đáp án chuẩn.",
      },
    };
  }

  if (check.kind === "swapped") {
    return {
      ...unchanged,
      askUnknownMeaning: true,
      notes: [
        "Đúng các giá trị nhưng gán KHÁC đáp án chuẩn (có thể đảo ẩn) — hỏi em mỗi ẩn là đại lượng nào, KHÔNG khen đáp án đúng.",
      ],
    };
  }

  return {
    ...unchanged,
    errorLine: check.line,
    verification: {
      method: "expected_answer",
      status: "unverified",
      definiteError: true,
      detail: "Đáp số cuối KHÔNG khớp đáp án chuẩn.",
    },
  };
}

export function askForUnknownMeaning(feedback: TutorFeedback): TutorFeedback {
  if (feedback.stepStatus === "INCORRECT") return feedback;
  return {
    ...feedback,
    stepStatus: "NEEDS_CLARIFICATION",
    errorKind: null,
    errorLocation: null,
    errorLine: null,
    explanation: null,
    nextHint: null,
    comment:
      "Em tìm ra đúng các số rồi, nhưng thầy/cô chưa chắc em gán đúng cho từng ẩn.",
    guidingQuestion:
      "Mỗi ẩn trong bài của em là đại lượng nào? Em đối chiếu lại với đề nhé.",
  };
}
