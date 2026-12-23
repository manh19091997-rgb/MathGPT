import "server-only";

import type { TutorEntry } from "@/components/tutor/TutorPanel";
import type { CurrentStudent } from "@/lib/auth/studentSession";
import { createServiceClient } from "@/lib/supabase/server";


export interface StudentAssignmentView {
  id: string;
  name: string;
  description: string;
  topic: string;
  maxScore: number;
  status: "published" | "closed";
  aiEnabled: boolean;
  hintsEnabled: boolean;
  maxHintLevel: number;
  submissionStatus: "not_started" | "in_progress" | "submitted" | "graded";
  submittedAt: string | null;
  content: string;
  problemImagePath: string | null;
  answer: string;
  tutorEntries: TutorEntry[];
}

export interface StudentAssignmentListItem {
  id: string;
  name: string;
  topic: string;
  maxScore: number;
  status: "published" | "closed";
  submissionStatus: "not_started" | "in_progress" | "submitted" | "graded";
}

export async function listAssignmentsForStudent(
  student: CurrentStudent,
): Promise<StudentAssignmentListItem[]> {
  const service = createServiceClient();

  const { data, error } = await service
    .from("assignments")
    .select("id, name, topic, max_score, status, submissions(status, member_id)")
    .eq("class_id", student.classId)
    .eq("submissions.member_id", student.memberId)
    .in("status", ["published", "closed"])
    .order("created_at", { ascending: true });

  if (error) throw new Error(`Không tải được danh sách bài tập: ${error.message}`);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data ?? []).map((row: any) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const own = (row.submissions ?? []).find((s: any) => s.member_id === student.memberId);
    return {
      id: row.id,
      name: row.name,
      topic: row.topic,
      maxScore: row.max_score,
      status: row.status,
      submissionStatus: own ? own.status : "not_started",
    };
  });
}

async function loadTutorEntries(submissionId: string): Promise<TutorEntry[]> {
  const service = createServiceClient();
  const [{ data: latest }, { data: hintRows }] = await Promise.all([
    service
      .from("tutor_feedback")
      .select(
        "step_status, error_kind, comment, error_location, explanation, guiding_question, next_hint, verification_status, error_line, ai_used, created_at",
      )
      .eq("submission_id", submissionId)
      .eq("kind", "step_analysis")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    service
      .from("tutor_feedback")
      .select("hint_level_used, next_hint, created_at")
      .eq("submission_id", submissionId)
      .eq("kind", "hint")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  const dated: { createdAt: string; entry: TutorEntry }[] = [];
  if (latest) {
    dated.push({
      createdAt: latest.created_at,
      entry: {
        kind: "feedback",
        aiUsed: latest.ai_used ?? true,
        feedback: {
          stepStatus: latest.step_status,
          errorKind: latest.error_kind,
          comment: latest.comment,
          errorLocation: latest.error_location || null,
          explanation: latest.explanation || null,
          guidingQuestion: latest.guiding_question || null,
          nextHint: latest.next_hint || null,
          verificationStatus: latest.verification_status,
          errorLine: latest.error_line ?? null,
        },
      },
    });
  }
  const seenLevels = new Set<number>();
  for (const row of hintRows ?? []) {
    const level = row.hint_level_used;
    if (!level || !row.next_hint || seenLevels.has(level)) continue;
    seenLevels.add(level);
    dated.push({
      createdAt: row.created_at,
      entry: { kind: "hint", level, content: row.next_hint },
    });
  }
  return dated
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
    .map(({ entry }) => entry);
}

export async function getAssignmentForStudent(
  student: CurrentStudent,
  assignmentId: string,
): Promise<StudentAssignmentView | null> {
  const service = createServiceClient();

  const { data, error } = await service
    .from("assignments")
    .select(
      "id, name, description, topic, max_score, status, class_id, ai_enabled, hints_enabled, max_hint_level, content, problem_image_path",
    )
    .eq("id", assignmentId)
    .eq("class_id", student.classId)
    .in("status", ["published", "closed"])
    .maybeSingle();

  if (error) throw new Error(`Không tải được bài tập: ${error.message}`);
  if (!data) return null;

  const { data: submission } = await service
    .from("submissions")
    .select("id, status, submitted_at, answer")
    .eq("assignment_id", assignmentId)
    .eq("member_id", student.memberId)
    .order("attempt_number", { ascending: false })
    .limit(1)
    .maybeSingle();

  const tutorEntries = submission
    ? await loadTutorEntries(submission.id)
    : [];

  return {
    id: data.id,
    name: data.name,
    description: data.description,
    topic: data.topic,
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
    content: data.content,
    problemImagePath: data.problem_image_path ?? null,
    answer: submission?.answer ?? "",
    tutorEntries,
  };
}

export type SaveProgressResult =
  | "ok"
  | "already_submitted"
  | "assignment_unavailable";

export async function saveProgressForStudent(
  student: CurrentStudent,
  assignmentId: string,
  answer: string,
): Promise<SaveProgressResult> {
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
    .select("id, status")
    .eq("assignment_id", assignmentId)
    .eq("member_id", student.memberId)
    .eq("attempt_number", 1)
    .maybeSingle();

  if (existing?.status === "submitted" || existing?.status === "graded") {
    return "already_submitted";
  }

  if (existing) {
    const { error } = await service
      .from("submissions")
      .update({ answer, updated_at: new Date().toISOString() })
      .eq("id", existing.id);
    if (error) throw new Error(`Không lưu được bài làm: ${error.message}`);
    return "ok";
  }

  const { data: created, error: createError } = await service
    .from("submissions")
    .insert({
      assignment_id: assignmentId,
      member_id: student.memberId,
      status: "in_progress",
      attempt_number: 1,
      answer,
    })
    .select("id")
    .single();

  if (createError || !created) {
    throw new Error(`Không tạo được bài nộp: ${createError?.message}`);
  }

  return "ok";
}

export async function submitAssignmentForStudent(
  student: CurrentStudent,
  assignmentId: string,
): Promise<
  "ok" | "already_submitted" | "no_work" | "assignment_unavailable"
> {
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
    .select("id, status, answer")
    .eq("assignment_id", assignmentId)
    .eq("member_id", student.memberId)
    .eq("attempt_number", 1)
    .maybeSingle();

  if (!existing) return "no_work";
  if (existing.status === "submitted" || existing.status === "graded") {
    return "already_submitted";
  }
  if (!existing.answer.trim()) return "no_work";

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
