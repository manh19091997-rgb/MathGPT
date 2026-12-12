import "server-only";

import { createServiceClient } from "@/lib/supabase/server";
import {
  INVALID_TOPIC_MESSAGE,
  isTopicAllowedForClass,
} from "@/lib/db/topics";
import type { AssignmentRow } from "@/lib/db/types";


export interface AssignmentListRow extends AssignmentRow {
  className: string;
}

export async function listAssignmentsForTeacher(
  teacherId: string,
): Promise<AssignmentListRow[]> {
  const service = createServiceClient();
  const { data, error } = await service
    .from("assignments")
    .select("*, classes!inner(name)")
    .eq("teacher_id", teacherId)
    .order("created_at", { ascending: false });

  if (error) throw new Error(`Không tải được danh sách bài tập: ${error.message}`);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data ?? []).map((row: any) => ({
    ...row,
    className: row.classes?.name ?? "",
    classes: undefined,
  }));
}

export interface AssignmentDetail extends AssignmentRow {
  className: string;
}

export async function getAssignmentDetailForTeacher(
  teacherId: string,
  assignmentId: string,
): Promise<AssignmentDetail | null> {
  const service = createServiceClient();
  const { data, error } = await service
    .from("assignments")
    .select("*, classes!inner(name)")
    .eq("id", assignmentId)
    .eq("teacher_id", teacherId)
    .maybeSingle();

  if (error) throw new Error(`Không tải được bài tập: ${error.message}`);
  if (!data) return null;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const row = data as any;
  return {
    ...row,
    classes: undefined,
    className: row.classes?.name ?? "",
  };
}

export interface ProblemInput {
  content: string;
  type: "tu_luan" | "trac_nghiem" | "dien_dau";
  expectedAnswer?: string;
  referenceSolution?: string;
  gradingGuide?: string;
  commonMistakes?: string;
  checkMethod?: string;
  hints?: Record<number, string | undefined>;
  problemImagePath?: string;
  solutionImagePath?: string;
}

function hintsToJsonb(
  hints: ProblemInput["hints"],
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const level of [1, 2, 3, 4]) {
    const content = hints?.[level]?.trim();
    if (content) out[String(level)] = content;
  }
  return out;
}

function problemColumns(problem: ProblemInput) {
  return {
    content: problem.content,
    question_type: problem.type,
    expected_answer: problem.expectedAnswer ?? "",
    reference_solution: problem.referenceSolution ?? "",
    grading_guide: problem.gradingGuide ?? "",
    common_mistakes: problem.commonMistakes ?? "",
    check_method: problem.checkMethod ?? "",
    problem_image_path: problem.problemImagePath ?? null,
    solution_image_path: problem.solutionImagePath ?? null,
    hints: hintsToJsonb(problem.hints),
  };
}

export interface CreateAssignmentInput {
  classId: string;
  name: string;
  description?: string;
  topic?: string;
  startAt?: string | null;
  maxScore: number;
  status: "draft" | "published";
  aiEnabled: boolean;
  hintsEnabled: boolean;
  maxHintLevel: number;
  showSolutionAfterSubmit: boolean;
  maxAttempts: number;
  allowEditAfterFeedback: boolean;
  answerOpenAt?: string | null;
  referenceMaterials?: Array<{ filename: string; text: string }>;
  problem: ProblemInput;
}

export async function createAssignmentForTeacher(
  teacherId: string,
  input: CreateAssignmentInput,
): Promise<AssignmentRow> {
  const service = createServiceClient();

  const { data: ownedClass } = await service
    .from("classes")
    .select("id")
    .eq("id", input.classId)
    .eq("teacher_id", teacherId)
    .maybeSingle();

  if (!ownedClass) {
    throw new Error("Lớp áp dụng không tồn tại hoặc không thuộc quyền của bạn.");
  }

  if (
    !(await isTopicAllowedForClass(teacherId, input.classId, input.topic ?? ""))
  ) {
    throw new Error(INVALID_TOPIC_MESSAGE);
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
      max_score: input.maxScore,
      status: input.status,
      ai_enabled: input.aiEnabled,
      hints_enabled: input.hintsEnabled,
      max_hint_level: input.maxHintLevel,
      show_solution_after_submit: input.showSolutionAfterSubmit,
      max_attempts: input.maxAttempts,
      allow_edit_after_feedback: input.allowEditAfterFeedback,
      answer_open_at: input.answerOpenAt ?? null,
      reference_materials: input.referenceMaterials ?? [],
      ...problemColumns(input.problem),
    })
    .select("*")
    .single();

  if (assignmentError || !assignment) {
    throw new Error(`Không tạo được bài tập: ${assignmentError?.message}`);
  }

  return assignment;
}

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

export interface EditAssignmentInput {
  name: string;
  description?: string;
  topic?: string;
  startAt?: string | null;
  maxScore: number;
  aiEnabled: boolean;
  hintsEnabled: boolean;
  maxHintLevel: number;
  showSolutionAfterSubmit: boolean;
  maxAttempts: number;
  allowEditAfterFeedback: boolean;
  answerOpenAt?: string | null;
  referenceMaterials?: Array<{ filename: string; text: string }>;
  problem: ProblemInput;
}

export async function updateAssignmentContentForTeacher(
  teacherId: string,
  assignmentId: string,
  input: EditAssignmentInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const service = createServiceClient();

  const { data: existing } = await service
    .from("assignments")
    .select("class_id, topic")
    .eq("id", assignmentId)
    .eq("teacher_id", teacherId)
    .maybeSingle();
  if (!existing) {
    return { ok: false, error: "Không tìm thấy bài tập của bạn." };
  }
  if (
    !(await isTopicAllowedForClass(
      teacherId,
      existing.class_id,
      input.topic ?? "",
      existing.topic,
    ))
  ) {
    return { ok: false, error: INVALID_TOPIC_MESSAGE };
  }

  const { data, error } = await service
    .from("assignments")
    .update({
      name: input.name,
      description: input.description ?? "",
      topic: input.topic ?? "",
      start_at: input.startAt ?? null,
      max_score: input.maxScore,
      ai_enabled: input.aiEnabled,
      hints_enabled: input.hintsEnabled,
      max_hint_level: input.maxHintLevel,
      show_solution_after_submit: input.showSolutionAfterSubmit,
      max_attempts: input.maxAttempts,
      allow_edit_after_feedback: input.allowEditAfterFeedback,
      answer_open_at: input.answerOpenAt ?? null,
      reference_materials: input.referenceMaterials ?? [],
      ...problemColumns(input.problem),
      updated_at: new Date().toISOString(),
    })
    .eq("id", assignmentId)
    .eq("teacher_id", teacherId)
    .select("id");

  if (error) {
    return { ok: false, error: `Không lưu được bài tập: ${error.message}` };
  }
  if (!data || data.length === 0) {
    return { ok: false, error: "Không tìm thấy bài tập của bạn." };
  }

  return { ok: true };
}
