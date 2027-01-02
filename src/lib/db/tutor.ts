import "server-only";

import type { CurrentStudent } from "@/lib/auth/studentSession";
import { createServiceClient } from "@/lib/supabase/server";
import type { TutorFeedback } from "@/lib/ai/adapter";

export interface TutorContext {
  problemContent: string;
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
  assignmentOpen: boolean;
  submissionId: string | null;
  answer: string;
  grade?: number;
}

export async function getTutorContext(
  student: CurrentStudent,
  assignmentId: string,
): Promise<TutorContext | null> {
  const service = createServiceClient();

  const [assignmentResult, submissionResult] = await Promise.all([
    service
      .from("assignments")
      .select(
        "id, class_id, status, ai_enabled, hints_enabled, max_hint_level, show_solution_after_submit, answer_open_at, content, expected_answer, reference_solution, grading_guide, common_mistakes, hints, classes(grade)",
      )
      .eq("id", assignmentId)
      .eq("class_id", student.classId)
      .maybeSingle(),
    service
      .from("submissions")
      .select("id, status, answer")
      .eq("assignment_id", assignmentId)
      .eq("member_id", student.memberId)
      .eq("attempt_number", 1)
      .maybeSingle(),
  ]);

  const { data: assignment } = assignmentResult;
  if (!assignment) return null;

  const { data: submission } = submissionResult;

  const hints: Record<number, string> = {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rawHints = (assignment.hints ?? {}) as Record<string, any>;
  for (const [level, content] of Object.entries(rawHints)) {
    const parsed = Number(level);
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 4) {
      hints[parsed] = typeof content === "string" ? content : String(content);
    }
  }

  return {
    problemContent: assignment.content,
    expectedAnswer: assignment.expected_answer ?? "",
    referenceSolution: assignment.reference_solution ?? "",
    gradingGuide: assignment.grading_guide ?? "",
    commonMistakes: assignment.common_mistakes ?? "",
    hints,
    aiEnabled: assignment.ai_enabled,
    hintsEnabled: assignment.hints_enabled,
    maxHintLevel: assignment.max_hint_level,
    showSolutionAfterSubmit: assignment.show_solution_after_submit,
    answerOpenAt: assignment.answer_open_at,
    submitted:
      submission?.status === "submitted" || submission?.status === "graded",
    assignmentOpen: assignment.status !== "closed",
    submissionId: submission?.id ?? null,
    answer: submission?.answer ?? "",
    grade: (assignment.classes as unknown as { grade: number } | null)?.grade,
  };
}

export async function getSubmissionId(
  student: CurrentStudent,
  assignmentId: string,
): Promise<string | null> {
  const service = createServiceClient();

  const { data: submission } = await service
    .from("submissions")
    .select("id")
    .eq("assignment_id", assignmentId)
    .eq("member_id", student.memberId)
    .eq("attempt_number", 1)
    .maybeSingle();

  return submission?.id ?? null;
}

export function countUnfinishedSinceCorrect(
  newestFirst: readonly { step_status: string; answer_snapshot: string | null }[],
  currentAnswer: string,
): number {
  const lastCorrect = newestFirst.findIndex(
    (row) => row.step_status === "CORRECT",
  );
  const seen = new Set<string | null>([currentAnswer]);
  let count = 0;
  for (const row of newestFirst.slice(
    0,
    lastCorrect < 0 ? newestFirst.length : lastCorrect,
  )) {
    const unfinished =
      row.step_status === "INCORRECT" ||
      row.step_status === "PARTIALLY_CORRECT";
    if (!unfinished || seen.has(row.answer_snapshot)) continue;
    if (row.answer_snapshot !== null) seen.add(row.answer_snapshot);
    count += 1;
  }
  return count;
}

export async function countUnfinishedAttempts(
  submissionId: string,
  currentAnswer: string,
): Promise<number> {
  const service = createServiceClient();

  const { data } = await service
    .from("tutor_feedback")
    .select("step_status, answer_snapshot")
    .eq("submission_id", submissionId)
    .eq("kind", "step_analysis")
    .order("created_at", { ascending: false })
    .limit(20);
  return countUnfinishedSinceCorrect(data ?? [], currentAnswer);
}

export async function saveTutorFeedback(input: {
  submissionId: string | null;
  kind: "step_analysis" | "hint" | "explain";
  feedback: TutorFeedback;
  hintLevelUsed?: number;
  aiUsed?: boolean;
  answer?: string;
}): Promise<void> {
  if (!input.submissionId) return;
  const service = createServiceClient();

  const { error } = await service.from("tutor_feedback").insert({
    submission_id: input.submissionId,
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
    error_line: input.feedback.errorLine ?? null,
    ai_used: input.aiUsed ?? true,
    answer_snapshot: input.answer ?? null,
  });

  if (error) {
    throw new Error(`Không lưu được phản hồi gia sư: ${error.message}`);
  }
}
