import "server-only";

import {
  analyzeStepWithAI,
  buildFallbackFeedback,
  isAIConfigured,
  reconcileFeedback,
  type TutorFeedback,
} from "@/lib/ai/adapter";
import type { CurrentStudent } from "@/lib/auth/studentSession";
import {
  getTutorContext,
  getWorkStepId,
  saveTutorFeedback,
} from "@/lib/db/tutor";
import { saveProgressForStudent } from "@/lib/db/submissions";
import { verifyStep } from "@/lib/math/verify";

/**
 * Dịch vụ gia sư AI (Phần VII – đặc tả).
 *
 * Luồng xử lý mỗi khi học sinh gửi một bước:
 * 1. Lưu tiến độ (bước giải vào cơ sở dữ liệu).
 * 2. MathVerificationService kiểm chứng bước (sự thật toán học).
 * 3. AI phân tích (hoặc phản hồi dự phòng nếu AI chưa cấu hình).
 * 4. Lưu phản hồi + kết quả kiểm chứng cho giáo viên xem sau.
 *
 * Phản hồi luôn có: trạng thái bước, nhận xét, vị trí lỗi, loại lỗi,
 * giải thích, câu hỏi dẫn dắt, gợi ý tiếp theo, trạng thái kiểm chứng.
 */

export interface AnalyzeResult {
  feedback: TutorFeedback;
  /** true nếu phản hồi đến từ AI (false = dự phòng từ kiểm chứng). */
  aiUsed: boolean;
}

export async function analyzeStudentStep(
  student: CurrentStudent,
  input: {
    assignmentId: string;
    questionId: string;
    steps: Array<{ content: string }>;
    stepIndex: number;
  },
): Promise<
  | { ok: true; result: AnalyzeResult }
  | { ok: false; reason: "no_context" | "already_submitted" | "assignment_unavailable" | "step_not_found" }
> {
  // 1. Ngữ cảnh dạy học (đáp án, hướng dẫn chấm — chỉ máy chủ).
  const context = await getTutorContext(
    student,
    input.assignmentId,
    input.questionId,
  );
  if (!context) return { ok: false, reason: "no_context" };

  // 2. Lưu tiến độ (đồng thời tạo work_step để gắn phản hồi).
  const saveResult = await saveProgressForStudent(student, input.assignmentId, [
    {
      questionId: input.questionId,
      finalAnswer: "",
      steps: input.steps.map((step) => ({ content: step.content })),
    },
  ]);
  if (saveResult === "already_submitted") {
    return { ok: false, reason: "already_submitted" };
  }
  if (saveResult === "assignment_unavailable") {
    return { ok: false, reason: "assignment_unavailable" };
  }

  // 3. Tìm work_step tương ứng vị trí bước.
  const stepInfo = await getWorkStepId(
    student,
    input.assignmentId,
    input.questionId,
    input.stepIndex + 1,
  );
  if (!stepInfo) return { ok: false, reason: "step_not_found" };

  // 4. Kiểm chứng toán học (độc lập AI).
  const currentStep = input.steps[input.stepIndex]?.content ?? "";
  const previousStep =
    input.stepIndex > 0 ? input.steps[input.stepIndex - 1]?.content : undefined;
  const verification = verifyStep({
    stepContent: currentStep,
    questionText: context.questionContent,
    previousStep,
  });

  // 5. AI phân tích — nếu lỗi hoặc chưa cấu hình thì dùng dự phòng.
  let feedback: TutorFeedback;
  let aiUsed = false;

  if (isAIConfigured()) {
    try {
      feedback = await analyzeStepWithAI({
        questionContent: context.questionContent,
        expectedAnswer: context.expectedAnswer,
        referenceSolution: context.referenceSolution,
        gradingGuide: context.gradingGuide,
        commonMistakes: context.commonMistakes,
        previousSteps: input.steps.slice(0, input.stepIndex).map((s) => s.content),
        currentStep,
        verification,
        maxHintLevel: Math.min(context.maxHintLevel, 3), // phân tích bước không cấp lời giải
        referenceMaterials: context.referenceMaterials,
      });
      aiUsed = true;
    } catch {
      feedback = buildFallbackFeedback(verification);
    }
  } else {
    feedback = buildFallbackFeedback(verification);
  }

  // Chốt chặn: kết quả kiểm chứng toán học luôn đúng cuối cùng —
  // AI không được đánh giá sai bước mà toán học đã xác nhận.
  feedback = reconcileFeedback(feedback, verification);

  // 6. Lưu phản hồi + kết quả kiểm chứng.
  await saveTutorFeedback({
    stepId: stepInfo.stepId,
    attemptId: stepInfo.attemptId,
    kind: "step_analysis",
    feedback,
    verification,
  });

  return { ok: true, result: { feedback, aiUsed } };
}

export interface HintResult {
  level: number;
  content: string;
  /** true nếu gợi ý do giáo viên soạn sẵn. */
  teacherAuthored: boolean;
}

/**
 * Học sinh xin gợi ý cấp N — tôn trọng quyền do giáo viên thiết lập.
 */
export async function requestHint(
  student: CurrentStudent,
  input: { assignmentId: string; questionId: string; level: number },
): Promise<
  | { ok: true; hint: HintResult }
  | {
      ok: false;
      reason:
        | "no_context"
        | "hints_disabled"
        | "level_not_allowed"
        | "assignment_unavailable";
    }
> {
  const context = await getTutorContext(
    student,
    input.assignmentId,
    input.questionId,
  );
  if (!context) return { ok: false, reason: "no_context" };

  // Bài đã đóng hoặc đã nộp xong: không xin gợi ý được nữa.
  if (context.submitted) {
    return { ok: false, reason: "assignment_unavailable" };
  }

  if (!context.hintsEnabled) {
    return { ok: false, reason: "hints_disabled" };
  }

  // Không được vượt quá mức gợi ý giáo viên cho phép.
  if (input.level > context.maxHintLevel) {
    return { ok: false, reason: "level_not_allowed" };
  }

  const content = context.hints[input.level]?.trim();
  const hintContent =
    content && content.length > 0
      ? content
      : "Giáo viên chưa soạn gợi ý cho cấp này. Em thử tự suy nghĩ thêm nhé!";

  // Ghi nhận số lần sử dụng gợi ý (phục vụ báo cáo giáo viên).
  const stepInfo = await getWorkStepId(
    student,
    input.assignmentId,
    input.questionId,
    1,
  );

  await saveTutorFeedback({
    stepId: stepInfo?.stepId ?? null,
    attemptId: stepInfo?.attemptId ?? null,
    kind: "hint",
    feedback: {
      stepStatus: "NOT_VERIFIED",
      errorKind: null,
      comment: `Học sinh xin gợi ý cấp ${input.level}.`,
      errorLocation: null,
      explanation: null,
      guidingQuestion: null,
      nextHint: hintContent,
      verificationStatus: "unverified",
    },
    hintLevelUsed: input.level,
  }).catch(() => {
    // Ghi nhận gợi ý là phụ — không chặn phản hồi nếu lưu lỗi
    // (ví dụ học sinh chưa có bước nào).
  });

  return {
    ok: true,
    hint: { level: input.level, content: hintContent, teacherAuthored: Boolean(content) },
  };
}
