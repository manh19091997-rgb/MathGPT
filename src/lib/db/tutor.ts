import "server-only";

import type { CurrentStudent } from "@/lib/auth/studentSession";
import { createServiceClient } from "@/lib/supabase/server";
import type { TutorFeedback } from "@/lib/ai/adapter";
import type { VerificationOutcome } from "@/lib/math/verify";

/**
 * Tầng truy cập dữ liệu cho gia sư AI.
 * Mọi truy vấn lọc theo member_id / class_id của phiên hiện tại.
 */

export interface TutorQuestionContext {
  questionContent: string;
  expectedAnswer: string;
  referenceSolution: string;
  gradingGuide: string;
  commonMistakes: string;
  hints: Record<number, string>;
  aiEnabled: boolean;
  hintsEnabled: boolean;
  maxHintLevel: number;
  showSolutionAfterSubmit: boolean;
  answerOpenAt: string | null;
  submitted: boolean;
  /** Tài liệu tham khảo của giáo viên (AI căn cứ khi hướng dẫn). */
  referenceMaterials: Array<{ filename: string; text: string }>;
}

/**
 * Lấy ngữ cảnh dạy học cho một câu hỏi (KÈM đáp án — chỉ dùng ở
 * máy chủ, không bao giờ gửi xuống trình duyệt học sinh).
 */
export async function getTutorContext(
  student: CurrentStudent,
  assignmentId: string,
  questionId: string,
): Promise<TutorQuestionContext | null> {
  const service = createServiceClient();

  const { data: assignment } = await service
    .from("assignments")
    .select(
      "id, class_id, ai_enabled, hints_enabled, max_hint_level, show_solution_after_submit, answer_open_at, reference_materials, questions!inner(id, content, expected_answer, reference_solution, question_rubrics(grading_guide, common_mistakes), question_hints(level, content))",
    )
    .eq("id", assignmentId)
    .eq("class_id", student.classId)
    .eq("questions.id", questionId)
    .maybeSingle();

  if (!assignment) return null;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const question = (assignment.questions as any[])[0];
  if (!question) return null;

  // Bài đã nộp của học sinh (để biết trạng thái).
  const { data: submission } = await service
    .from("submissions")
    .select("status")
    .eq("assignment_id", assignmentId)
    .eq("member_id", student.memberId)
    .eq("attempt_number", 1)
    .maybeSingle();

  const hints: Record<number, string> = {};
  for (const hint of question.question_hints ?? []) {
    hints[hint.level] = hint.content;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rubric: any = Array.isArray(question.question_rubrics)
    ? question.question_rubrics[0]
    : question.question_rubrics;

  return {
    questionContent: question.content,
    expectedAnswer: question.expected_answer ?? "",
    referenceSolution: question.reference_solution ?? "",
    gradingGuide: rubric?.grading_guide ?? "",
    commonMistakes: rubric?.common_mistakes ?? "",
    hints,
    aiEnabled: assignment.ai_enabled,
    hintsEnabled: assignment.hints_enabled,
    maxHintLevel: assignment.max_hint_level,
    showSolutionAfterSubmit: assignment.show_solution_after_submit,
    answerOpenAt: assignment.answer_open_at,
    submitted: submission?.status === "submitted" || submission?.status === "graded",
    referenceMaterials: (assignment.reference_materials ?? []) as Array<{
      filename: string;
      text: string;
    }>,
  };
}

/**
 * Lấy attempt + work_step theo vị trí bước (sau khi lưu tiến độ).
 */
export async function getWorkStepId(
  student: CurrentStudent,
  assignmentId: string,
  questionId: string,
  stepPosition: number,
): Promise<{ attemptId: string; stepId: string | null } | null> {
  const service = createServiceClient();

  const { data: submission } = await service
    .from("submissions")
    .select("id")
    .eq("assignment_id", assignmentId)
    .eq("member_id", student.memberId)
    .eq("attempt_number", 1)
    .maybeSingle();

  if (!submission) return null;

  const { data: attempt } = await service
    .from("question_attempts")
    .select("id, work_steps(id, position)")
    .eq("submission_id", submission.id)
    .eq("question_id", questionId)
    .maybeSingle();

  if (!attempt) return null;

  const step = (attempt.work_steps ?? []).find(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (s: any) => s.position === stepPosition,
  );

  return { attemptId: attempt.id, stepId: step?.id ?? null };
}

/**
 * Lưu kết quả kiểm chứng + phản hồi gia sư cho một bước giải.
 */
export async function saveTutorFeedback(input: {
  stepId: string | null;
  attemptId: string | null;
  kind: "step_analysis" | "hint" | "explain";
  feedback: TutorFeedback;
  verification?: VerificationOutcome;
  hintLevelUsed?: number;
}): Promise<void> {
  const service = createServiceClient();

  if (input.verification && input.stepId) {
    const { error } = await service.from("verification_results").insert({
      work_step_id: input.stepId,
      method: input.verification.method,
      status: input.verification.status,
      detail: input.verification.detail,
    });
    if (error) {
      throw new Error(`Không lưu được kết quả kiểm chứng: ${error.message}`);
    }
  }

  const { error } = await service.from("tutor_feedback").insert({
    work_step_id: input.stepId,
    attempt_id: input.attemptId,
    kind: input.kind,
    step_status: input.feedback.stepStatus,
    error_kind: input.feedback.errorKind,
    comment: input.feedback.comment ?? "",
    error_location: input.feedback.errorLocation ?? "",
    explanation: input.feedback.explanation ?? "",
    guiding_question: input.feedback.guidingQuestion ?? "",
    next_hint: input.feedback.nextHint ?? "",
    verification_status: input.feedback.verificationStatus,
    hint_level_used: input.hintLevelUsed ?? null,
  });

  if (error) {
    throw new Error(`Không lưu được phản hồi gia sư: ${error.message}`);
  }
}
