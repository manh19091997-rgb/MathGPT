import "server-only";

import { createServiceClient } from "@/lib/supabase/server";
import type { AssignmentRow } from "@/lib/db/types";

/**
 * Tầng truy cập dữ liệu bài tập.
 * MỌI hàm đều lọc theo teacher_id — giáo viên không thể chạm vào
 * bài tập không thuộc quyền sở hữu.
 *
 * Lưu ý bảo mật: expected_answer, reference_solution, hướng dẫn
 * chấm và gợi ý chỉ được trả về cho API phía giáo viên — không bao
 * giờ gửi cho trình duyệt học sinh khi chưa tới điều kiện mở đáp án.
 */

export interface AssignmentListRow extends AssignmentRow {
  className: string;
  questionCount: number;
}

/** Danh sách bài tập của giáo viên kèm tên lớp và số câu hỏi. */
export async function listAssignmentsForTeacher(
  teacherId: string,
): Promise<AssignmentListRow[]> {
  const service = createServiceClient();
  const { data, error } = await service
    .from("assignments")
    .select(
      "*, classes!inner(name), questions(id)",
    )
    .eq("teacher_id", teacherId)
    .order("created_at", { ascending: false });

  if (error) throw new Error(`Không tải được danh sách bài tập: ${error.message}`);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data ?? []).map((row: any) => ({
    ...row,
    className: row.classes?.name ?? "",
    questionCount: Array.isArray(row.questions) ? row.questions.length : 0,
    classes: undefined,
    questions: undefined,
  }));
}

export interface QuestionWithDetails {
  id: string;
  position: number;
  content: string;
  type: "tu_luan" | "trac_nghiem" | "dien_dau";
  maxScore: number;
  expectedAnswer: string;
  referenceSolution: string;
  gradingGuide: string;
  commonMistakes: string;
  expectedSteps: string;
  checkMethod: string;
  hints: Record<number, string>;
  problemImagePath: string | null;
  solutionImagePath: string | null;
}

export interface AssignmentDetail extends AssignmentRow {
  className: string;
  questions: QuestionWithDetails[];
}

/**
 * Chi tiết bài tập KÈM câu hỏi, đáp án, hướng dẫn chấm, gợi ý —
 * chỉ trả về cho chủ sở hữu (API giáo viên).
 */
export async function getAssignmentDetailForTeacher(
  teacherId: string,
  assignmentId: string,
): Promise<AssignmentDetail | null> {
  const service = createServiceClient();
  const { data, error } = await service
    .from("assignments")
    .select(
      "*, classes!inner(name), questions(*, question_rubrics(*), question_hints(level, content))",
    )
    .eq("id", assignmentId)
    .eq("teacher_id", teacherId)
    .maybeSingle();

  if (error) throw new Error(`Không tải được bài tập: ${error.message}`);
  if (!data) return null;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const row = data as any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const questions: QuestionWithDetails[] = (row.questions ?? []).map((q: any) => {
    const rubric = Array.isArray(q.question_rubrics)
      ? q.question_rubrics[0]
      : q.question_rubrics;
    const hints: Record<number, string> = {};
    for (const hint of q.question_hints ?? []) {
      hints[hint.level] = hint.content;
    }
    return {
      id: q.id,
      position: q.position,
      content: q.content,
      type: q.type,
      maxScore: q.max_score,
      expectedAnswer: q.expected_answer,
      referenceSolution: q.reference_solution,
      gradingGuide: rubric?.grading_guide ?? "",
      commonMistakes: rubric?.common_mistakes ?? "",
      expectedSteps: rubric?.expected_steps ?? "",
      checkMethod: rubric?.check_method ?? "",
      hints,
      problemImagePath: q.problem_image_path ?? null,
      solutionImagePath: q.solution_image_path ?? null,
    };
  });
  questions.sort(
    (a: QuestionWithDetails, b: QuestionWithDetails) => a.position - b.position,
  );

  return {
    id: row.id,
    class_id: row.class_id,
    teacher_id: row.teacher_id,
    name: row.name,
    description: row.description,
    topic: row.topic,
    start_at: row.start_at,
    due_at: row.due_at,
    max_score: row.max_score,
    status: row.status,
    ai_enabled: row.ai_enabled,
    hints_enabled: row.hints_enabled,
    max_hint_level: row.max_hint_level,
    show_solution_after_submit: row.show_solution_after_submit,
    max_attempts: row.max_attempts,
    allow_edit_after_feedback: row.allow_edit_after_feedback,
    answer_open_at: row.answer_open_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
    className: row.classes?.name ?? "",
    questions,
  };
}

export interface CreateAssignmentInput {
  classId: string;
  name: string;
  description?: string;
  topic?: string;
  startAt?: string | null;
  dueAt?: string | null;
  maxScore: number;
  status: "draft" | "published";
  aiEnabled: boolean;
  hintsEnabled: boolean;
  maxHintLevel: number;
  showSolutionAfterSubmit: boolean;
  maxAttempts: number;
  allowEditAfterFeedback: boolean;
  answerOpenAt?: string | null;
  questions: Array<{
    content: string;
    type: "tu_luan" | "trac_nghiem" | "dien_dau";
    maxScore: number;
    expectedAnswer?: string;
    referenceSolution?: string;
    gradingGuide?: string;
    commonMistakes?: string;
    expectedSteps?: string;
    checkMethod?: string;
    hints?: Record<number, string | undefined>;
    problemImagePath?: string;
    solutionImagePath?: string;
  }>;
}

/**
 * Tạo bài tập mới kèm câu hỏi, hướng dẫn chấm và gợi ý.
 * Kiểm tra lớp áp dụng thuộc quyền sở hữu trước khi lưu.
 * Nếu có lỗi giữa chừng, xóa bài tập đã tạo để không lưu nửa vời.
 */
export async function createAssignmentForTeacher(
  teacherId: string,
  input: CreateAssignmentInput,
): Promise<AssignmentRow> {
  const service = createServiceClient();

  // Kiểm tra quyền sở hữu lớp áp dụng.
  const { data: ownedClass } = await service
    .from("classes")
    .select("id")
    .eq("id", input.classId)
    .eq("teacher_id", teacherId)
    .maybeSingle();

  if (!ownedClass) {
    throw new Error("Lớp áp dụng không tồn tại hoặc không thuộc quyền của bạn.");
  }

  const { data: assignment, error: assignmentError } = await service
    .from("assignments")
    .insert({
      class_id: input.classId,
      teacher_id: teacherId,
      name: input.name,
      description: input.description ?? "",
      topic: input.topic ?? "",
      start_at: input.startAt ?? null,
      due_at: input.dueAt ?? null,
      max_score: input.maxScore,
      status: input.status,
      ai_enabled: input.aiEnabled,
      hints_enabled: input.hintsEnabled,
      max_hint_level: input.maxHintLevel,
      show_solution_after_submit: input.showSolutionAfterSubmit,
      max_attempts: input.maxAttempts,
      allow_edit_after_feedback: input.allowEditAfterFeedback,
      answer_open_at: input.answerOpenAt ?? null,
    })
    .select("*")
    .single();

  if (assignmentError || !assignment) {
    throw new Error(`Không tạo được bài tập: ${assignmentError?.message}`);
  }

  try {
    // Tạo toàn bộ câu hỏi trong một lần thêm.
    const questionRows = input.questions.map((question, index) => ({
      assignment_id: assignment.id,
      position: index + 1,
      content: question.content,
      type: question.type,
      max_score: question.maxScore,
      expected_answer: question.expectedAnswer ?? "",
      reference_solution: question.referenceSolution ?? "",
      problem_image_path: question.problemImagePath ?? null,
      solution_image_path: question.solutionImagePath ?? null,
    }));

    const { data: questions, error: questionsError } = await service
      .from("questions")
      .insert(questionRows)
      .select("id");

    if (questionsError || !questions) {
      throw new Error(`Không lưu được câu hỏi: ${questionsError?.message}`);
    }

    // Hướng dẫn chấm (mỗi câu một bản ghi).
    const rubricRows = questions.map((questionRow, index) => ({
      question_id: questionRow.id,
      expected_steps: input.questions[index].expectedSteps ?? "",
      grading_guide: input.questions[index].gradingGuide ?? "",
      common_mistakes: input.questions[index].commonMistakes ?? "",
      check_method: input.questions[index].checkMethod ?? "",
    }));

    const { error: rubricError } = await service
      .from("question_rubrics")
      .insert(rubricRows);
    if (rubricError) {
      throw new Error(`Không lưu được hướng dẫn chấm: ${rubricError.message}`);
    }

    // Gợi ý bốn cấp (chỉ lưu các cấp có nội dung).
    const hintRows: Array<{ question_id: string; level: number; content: string }> =
      [];
    questions.forEach((questionRow, index) => {
      const hints = input.questions[index].hints ?? {};
      for (const level of [1, 2, 3, 4]) {
        const content = hints[level]?.trim();
        if (content) {
          hintRows.push({ question_id: questionRow.id, level, content });
        }
      }
    });

    if (hintRows.length > 0) {
      const { error: hintError } = await service
        .from("question_hints")
        .insert(hintRows);
      if (hintError) {
        throw new Error(`Không lưu được gợi ý: ${hintError.message}`);
      }
    }

    return assignment;
  } catch (error) {
    // Không lưu nửa vời: xóa bài tập (cASCADE xóa câu hỏi + liên quan).
    await service.from("assignments").delete().eq("id", assignment.id);
    throw error;
  }
}

/**
 * Đổi trạng thái bài tập theo quy tắc:
 * draft → published (xuất bản), published → closed (đóng).
 * Trả về false nếu không tìm thấy hoặc chuyển trạng thái không hợp lệ.
 */
export async function updateAssignmentStatusForTeacher(
  teacherId: string,
  assignmentId: string,
  status: "published" | "closed",
): Promise<"ok" | "not_found" | "invalid_transition"> {
  const service = createServiceClient();

  const { data: current } = await service
    .from("assignments")
    .select("id, status")
    .eq("id", assignmentId)
    .eq("teacher_id", teacherId)
    .maybeSingle();

  if (!current) return "not_found";

  const allowed: Record<string, string> = {
    "draft->published": "published",
    "published->closed": "closed",
  };
  const next = allowed[`${current.status}->${status}`];
  if (!next) return "invalid_transition";

  const { error } = await service
    .from("assignments")
    .update({ status: next, updated_at: new Date().toISOString() })
    .eq("id", assignmentId)
    .eq("teacher_id", teacherId);

  if (error) throw new Error(`Không cập nhật được bài tập: ${error.message}`);
  return "ok";
}

/**
 * Xóa bài tập — chỉ khi còn ở trạng thái bản nháp.
 * Trả về: ok | not_found | not_draft.
 */
export async function deleteAssignmentForTeacher(
  teacherId: string,
  assignmentId: string,
): Promise<"ok" | "not_found" | "not_draft"> {
  const service = createServiceClient();

  const { data: current } = await service
    .from("assignments")
    .select("id, status")
    .eq("id", assignmentId)
    .eq("teacher_id", teacherId)
    .maybeSingle();

  if (!current) return "not_found";
  if (current.status !== "draft") return "not_draft";

  const { error } = await service
    .from("assignments")
    .delete()
    .eq("id", assignmentId)
    .eq("teacher_id", teacherId);

  if (error) throw new Error(`Không xóa được bài tập: ${error.message}`);
  return "ok";
}
