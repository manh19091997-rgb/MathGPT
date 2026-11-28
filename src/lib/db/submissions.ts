import "server-only";

import type { CurrentStudent } from "@/lib/auth/studentSession";
import { createServiceClient } from "@/lib/supabase/server";

/**
 * Tầng truy cập dữ liệu phía học sinh.
 *
 * BẢO MẬT: các hàm ở đây chỉ trả về "chiếu an toàn" cho học sinh —
 * đề bài, điểm, bước làm CỦA CHÍNH HỌC SINH ĐÓ. Đáp án chuẩn,
 * lời giải, hướng dẫn chấm và gợi ý KHÔNG BAO GIỜ xuất hiện ở đây.
 * Mọi truy vấn đều lọc theo member_id của phiên hiện tại — học sinh
 * không thể xem bài làm của người khác.
 */

export interface StudentQuestionView {
  id: string;
  position: number;
  content: string;
  type: "tu_luan" | "trac_nghiem" | "dien_dau";
  maxScore: number;
  /** Ảnh đề bài (đường dẫn API có kiểm tra quyền). */
  problemImagePath: string | null;
  /** Câu trả lời cuối của học sinh cho câu này. */
  finalAnswer: string;
  /** Các bước giải học sinh đã nhập. */
  steps: Array<{ id: string; content: string }>;
}

export interface StudentAssignmentView {
  id: string;
  name: string;
  description: string;
  topic: string;
  dueAt: string | null;
  maxScore: number;
  status: "published" | "closed";
  /** Cấu hình AI + gợi ý (chỉ hiển thị quyền — máy chủ vẫn là người quyết định). */
  aiEnabled: boolean;
  hintsEnabled: boolean;
  maxHintLevel: number;
  submissionStatus: "not_started" | "in_progress" | "submitted" | "graded";
  submittedAt: string | null;
  questions: StudentQuestionView[];
}

export interface StudentAssignmentListItem {
  id: string;
  name: string;
  topic: string;
  dueAt: string | null;
  maxScore: number;
  status: "published" | "closed";
  submissionStatus: "not_started" | "in_progress" | "submitted" | "graded";
  questionCount: number;
}

/**
 * Danh sách bài tập trong lớp của học sinh KÈM trạng thái làm bài
 * của chính học sinh đó.
 */
export async function listAssignmentsForStudent(
  student: CurrentStudent,
): Promise<StudentAssignmentListItem[]> {
  const service = createServiceClient();

  // Lấy toàn bộ bài tập mở của lớp KÈM bài nộp của học sinh này
  // (có thể không có — nghĩa là chưa làm).
  const { data, error } = await service
    .from("assignments")
    .select(
      "id, name, topic, due_at, max_score, status, questions(id), submissions(status, member_id)",
    )
    .eq("class_id", student.classId)
    .in("status", ["published", "closed"])
    .order("due_at", { ascending: true });

  if (error) throw new Error(`Không tải được danh sách bài tập: ${error.message}`);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data ?? []).map((row: any) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const own = (row.submissions ?? []).find((s: any) => s.member_id === student.memberId);
    return {
      id: row.id,
      name: row.name,
      topic: row.topic,
      dueAt: row.due_at,
      maxScore: row.max_score,
      status: row.status,
      submissionStatus: own ? own.status : "not_started",
      questionCount: Array.isArray(row.questions) ? row.questions.length : 0,
    };
  });
}

/**
 * Chi tiết bài tập theo GÓC NHÌN HỌC SINH: đề bài + bài làm của
 * chính học sinh. KHÔNG kèm đáp án, lời giải, gợi ý hay hướng dẫn chấm.
 */
export async function getAssignmentForStudent(
  student: CurrentStudent,
  assignmentId: string,
): Promise<StudentAssignmentView | null> {
  const service = createServiceClient();

  const { data, error } = await service
    .from("assignments")
    .select(
      "id, name, description, topic, due_at, max_score, status, class_id, ai_enabled, hints_enabled, max_hint_level, questions(id, position, content, type, max_score, problem_image_path)",
    )
    .eq("id", assignmentId)
    .eq("class_id", student.classId)
    .in("status", ["published", "closed"])
    .maybeSingle();

  if (error) throw new Error(`Không tải được bài tập: ${error.message}`);
  if (!data) return null;

  // Lấy bài nộp CỦA HỌC SINH NÀY (kèm các bước giải).
  const { data: submission } = await service
    .from("submissions")
    .select(
      "id, status, submitted_at, question_attempts(id, question_id, final_answer, work_steps(id, content, position))",
    )
    .eq("assignment_id", assignmentId)
    .eq("member_id", student.memberId)
    .order("attempt_number", { ascending: false })
    .limit(1)
    .maybeSingle();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const attemptByQuestion = new Map<string, any>();
  for (const attempt of submission?.question_attempts ?? []) {
    attemptByQuestion.set(attempt.question_id, attempt);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const questions: StudentQuestionView[] = (data.questions ?? []).map((q: any) => {
    const attempt = attemptByQuestion.get(q.id);
    const steps = (attempt?.work_steps ?? [])
      .slice()
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .sort((a: any, b: any) => a.position - b.position)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((s: any) => ({ id: s.id, content: s.content }));
    return {
      id: q.id,
      position: q.position,
      content: q.content,
      type: q.type,
      maxScore: q.max_score,
      problemImagePath: q.problem_image_path ?? null,
      finalAnswer: attempt?.final_answer ?? "",
      steps,
    };
  });
  questions.sort(
    (a: StudentQuestionView, b: StudentQuestionView) => a.position - b.position,
  );

  return {
    id: data.id,
    name: data.name,
    description: data.description,
    topic: data.topic,
    dueAt: data.due_at,
    maxScore: data.max_score,
    status: data.status as "published" | "closed",
    aiEnabled: data.ai_enabled,
    hintsEnabled: data.hints_enabled,
    maxHintLevel: data.max_hint_level,
    submissionStatus: (submission?.status ?? "not_started") as
      | "not_started"
      | "in_progress"
      | "submitted"
      | "graded",
    submittedAt: submission?.submitted_at ?? null,
    questions,
  };
}

export interface QuestionProgressInput {
  questionId: string;
  finalAnswer: string;
  steps: Array<{ content: string }>;
}

/**
 * Lưu tiến độ làm bài của học sinh:
 * tạo/cập nhật bài nộp + lần làm từng câu + toàn bộ bước giải.
 * Không cho lưu nếu bài đã nộp (phải làm lại qua quy trình riêng).
 */
export async function saveProgressForStudent(
  student: CurrentStudent,
  assignmentId: string,
  questionProgress: QuestionProgressInput[],
): Promise<"ok" | "already_submitted" | "assignment_unavailable"> {
  const service = createServiceClient();

  // Bài tập phải thuộc lớp của học sinh và đang mở.
  const { data: assignment } = await service
    .from("assignments")
    .select("id, status")
    .eq("id", assignmentId)
    .eq("class_id", student.classId)
    .maybeSingle();

  if (!assignment || assignment.status === "closed") {
    return "assignment_unavailable";
  }

  // Bài nộp hiện tại (nếu có).
  const { data: existing } = await service
    .from("submissions")
    .select("id, status")
    .eq("assignment_id", assignmentId)
    .eq("member_id", student.memberId)
    .eq("attempt_number", 1)
    .maybeSingle();

  if (existing?.status === "submitted" || existing?.status === "graded") {
    return "already_submitted";
  }

  let submissionId = existing?.id;
  if (!submissionId) {
    const { data: created, error: createError } = await service
      .from("submissions")
      .insert({
        assignment_id: assignmentId,
        member_id: student.memberId,
        status: "in_progress",
        attempt_number: 1,
      })
      .select("id")
      .single();

    if (createError || !created) {
      throw new Error(`Không tạo được bài nộp: ${createError?.message}`);
    }
    submissionId = created.id;
  }

  for (const progress of questionProgress) {
    // Lấy lần làm câu hỏi hiện tại.
    const { data: attempt } = await service
      .from("question_attempts")
      .select("id")
      .eq("submission_id", submissionId)
      .eq("question_id", progress.questionId)
      .maybeSingle();

    let attemptId = attempt?.id;
    if (!attemptId) {
      const { data: created, error: attemptError } = await service
        .from("question_attempts")
        .insert({
          submission_id: submissionId,
          question_id: progress.questionId,
          final_answer: progress.finalAnswer,
        })
        .select("id")
        .single();

      if (attemptError || !created) {
        throw new Error(`Không lưu được lần làm: ${attemptError?.message}`);
      }
      attemptId = created.id;
    } else {
      await service
        .from("question_attempts")
        .update({
          final_answer: progress.finalAnswer,
          updated_at: new Date().toISOString(),
        })
        .eq("id", attemptId);
    }

    // Cập nhật bước giải theo cách GIỮ NGUYÊN ID các bước đã có
    // (phản hồi AI gắn với bước không bị xóa mất).
    const { data: existingSteps } = await service
      .from("work_steps")
      .select("id, position, content")
      .eq("attempt_id", attemptId)
      .order("position", { ascending: true });

    const existing = existingSteps ?? [];
    const targetSteps = progress.steps
      .map((step, index) => ({
        content: step.content.trim(),
        position: index + 1,
      }))
      .filter((row) => row.content.length > 0);

    for (let i = 0; i < targetSteps.length; i += 1) {
      const target = targetSteps[i];
      const current = existing[i];
      if (current) {
        if (current.content !== target.content || current.position !== target.position) {
          await service
            .from("work_steps")
            .update({ content: target.content, position: target.position })
            .eq("id", current.id);
        }
      } else {
        const { error: stepError } = await service.from("work_steps").insert({
          attempt_id: attemptId,
          position: target.position,
          content: target.content,
        });
        if (stepError) {
          throw new Error(`Không lưu được bước giải: ${stepError.message}`);
        }
      }
    }

    // Xóa các bước bị học sinh loại bỏ (phản hồi của chúng bị xóa theo).
    if (existing.length > targetSteps.length) {
      const staleIds = existing.slice(targetSteps.length).map((step) => step.id);
      await service.from("work_steps").delete().in("id", staleIds);
    }
  }

  await service
    .from("submissions")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", submissionId);

  return "ok";
}

/**
 * Nộp bài: đánh dấu bài nộp đã hoàn thành.
 * Yêu cầu đã có ít nhất một bản ghi tiến độ (không nộp bài trống).
 */
export async function submitAssignmentForStudent(
  student: CurrentStudent,
  assignmentId: string,
): Promise<"ok" | "already_submitted" | "no_work" | "assignment_unavailable"> {
  const service = createServiceClient();

  const { data: assignment } = await service
    .from("assignments")
    .select("id, status")
    .eq("id", assignmentId)
    .eq("class_id", student.classId)
    .maybeSingle();

  if (!assignment || assignment.status === "closed") {
    return "assignment_unavailable";
  }

  const { data: existing } = await service
    .from("submissions")
    .select("id, status, question_attempts(id)")
    .eq("assignment_id", assignmentId)
    .eq("member_id", student.memberId)
    .eq("attempt_number", 1)
    .maybeSingle();

  if (!existing) return "no_work";
  if (existing.status === "submitted" || existing.status === "graded") {
    return "already_submitted";
  }
  if (!existing.question_attempts || existing.question_attempts.length === 0) {
    return "no_work";
  }

  const { error } = await service
    .from("submissions")
    .update({
      status: "submitted",
      submitted_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", existing.id);

  if (error) throw new Error(`Không nộp được bài: ${error.message}`);
  return "ok";
}
