import "server-only";

import {
  aggregateErrors,
  type ErrorEntry,
  type ErrorStat,
} from "@/lib/errorStats";
import { createServiceClient } from "@/lib/supabase/server";
import {
  aggregateTopics,
  type TopicEntry,
  type TopicStat,
} from "@/lib/topics";



export interface AssignmentReportStudent {
  submissionId: string;
  memberId: string;
  displayName: string;
  status: string;
  score: number | null;
  gradingNote: string;
  submittedAt: string | null;
  lineCount: number;
  hintCount: number;
  feedbackCount: number;
  aiEval: {
    score: number;
    finalCorrect: boolean;
    errors: string[];
    hintCount: number;
  } | null;
}

export interface ProblemStat {
  content: string;
  analyzedCount: number;
  correctCount: number;
  incorrectCount: number;
}

export interface AssignmentReport {
  id: string;
  name: string;
  maxScore: number;
  status: string;
  totals: {
    students: number;
    notStarted: number;
    started: number;
    submitted: number;
    hintsUsed: number;
  };
  students: AssignmentReportStudent[];
  problemStat: ProblemStat | null;
  errorStats: ErrorStat[];
}

export interface StudentFeedbackView {
  kind: string;
  stepStatus: string;
  errorLocation: string;
  comment: string;
  guidingQuestion: string;
  hintLevelUsed: number | null;
  createdAt: string;
}

export interface StudentWorkItem {
  submissionId: string;
  assignmentId: string;
  assignmentName: string;
  topic: string;
  maxScore: number;
  submissionStatus: string;
  score: number | null;
  gradingNote: string;
  submittedAt: string | null;
  problemContent: string;
  answer: string;
  feedbacks: StudentFeedbackView[];
  aiEval: {
    score: number;
    finalCorrect: boolean;
    errors: string[];
  } | null;
}

export interface StudentReport {
  memberId: string;
  displayName: string;
  className: string;
  joinedAt: string;
  isActive: boolean;
  works: StudentWorkItem[];
  hintUsageTotal: number;
  topicStats: TopicStat[];
  errorStats: ErrorStat[];
}


// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = any;

function selectSubmissionsWithProcess(): string {
  return `id, status, score, grading_note, submitted_at, created_at, answer,
    class_members(id, display_name, joined_at, is_active),
    submission_evals(score, final_correct, errors, hint_count, error_kind, error_location),
    tutor_feedback(kind, step_status, error_kind, error_location, comment, guiding_question, hint_level_used, created_at)`;
}

function toFeedbackViews(rows: AnyRow[]): StudentFeedbackView[] {
  return (rows ?? [])
    .slice()
    .sort((a: AnyRow, b: AnyRow) =>
      String(a.created_at).localeCompare(String(b.created_at)),
    )
    .map((f: AnyRow) => ({
      kind: f.kind,
      stepStatus: f.step_status,
      errorLocation: f.error_location ?? "",
      comment: f.comment,
      guidingQuestion: f.guiding_question,
      hintLevelUsed: f.hint_level_used,
      createdAt: f.created_at,
    }));
}

function countLines(answer: string): number {
  return answer.split(/\r?\n/).filter((line) => line.trim().length > 0).length;
}


function toErrorEntries(
  submissions: AnyRow[],
  assignment?: { id: string; name: string },
): ErrorEntry[] {
  return submissions.flatMap((submission) =>
    [
      ...(submission.tutor_feedback ?? []).filter(
        (f: AnyRow) => f.kind === "step_analysis",
      ),
      ...[submission.submission_evals ?? []].flat(),
    ]
      .map((f: AnyRow) => ({
        memberId: submission.class_members?.id ?? "",
        memberName: submission.class_members?.display_name ?? "",
        assignmentId: (assignment ?? submission.assignments)?.id ?? "",
        assignmentName: (assignment ?? submission.assignments)?.name ?? "",
        errorKind: f.error_kind,
        errorLocation: f.error_location,
      })),
  );
}

function toTopicEntries(
  submissions: AnyRow[],
  assignment: AnyRow,
): TopicEntry[] {
  return submissions.flatMap((submission) =>
    [submission.submission_evals ?? []].flat().map((evalRow: AnyRow) => ({
      memberId: submission.class_members?.id ?? "",
      memberName: submission.class_members?.display_name ?? "",
      grade: assignment.classes?.grade,
      topic: assignment.topic,
      finalCorrect: Boolean(evalRow.final_correct),
      hintCount: evalRow.hint_count ?? 0,
    })),
  );
}

function fromActiveMembers(submissions: AnyRow[]): AnyRow[] {
  return submissions.filter(
    (submission) => submission.class_members?.is_active !== false,
  );
}

export async function getAssignmentReport(
  teacherId: string,
  assignmentId: string,
): Promise<AssignmentReport | null> {
  const service = createServiceClient();

  const { data, error } = await service
    .from("assignments")
    .select(
      `id, name, max_score, status, content,
       submissions(${selectSubmissionsWithProcess()})`,
    )
    .eq("id", assignmentId)
    .eq("teacher_id", teacherId)
    .maybeSingle();

  if (error) throw new Error(`Không tải được báo cáo: ${error.message}`);
  if (!data) return null;

  const rows = data as AnyRow;
  const submissions: AnyRow[] = rows.submissions ?? [];

  const students: AssignmentReportStudent[] = submissions
    .map((submission) => {
      const feedbacks: AnyRow[] = submission.tutor_feedback ?? [];
      const rawEval = submission.submission_evals;
      const evalRow = Array.isArray(rawEval) ? rawEval[0] : rawEval;
      return {
        submissionId: submission.id,
        memberId: submission.class_members?.id ?? "",
        displayName: submission.class_members?.display_name ?? "",
        status: submission.status,
        score: submission.score,
        gradingNote: submission.grading_note ?? "",
        submittedAt: submission.submitted_at,
        lineCount: countLines(submission.answer ?? ""),
        hintCount: feedbacks.filter((f) => f.kind === "hint").length,
        feedbackCount: feedbacks.filter((f) => f.kind === "step_analysis").length,
        aiEval: evalRow
          ? {
              score: Number(evalRow.score),
              finalCorrect: evalRow.final_correct,
              errors: evalRow.errors ?? [],
              hintCount: evalRow.hint_count ?? 0,
            }
          : null,
      };
    })
    .sort((a, b) => a.displayName.localeCompare(b.displayName, "vi"));

  const analysisFeedbacks = submissions.flatMap((submission) =>
    (submission.tutor_feedback ?? []).filter(
      (f: AnyRow) => f.kind === "step_analysis",
    ),
  );

  const problemStat: ProblemStat | null = rows.content
    ? {
        content: rows.content,
        analyzedCount: analysisFeedbacks.length,
        correctCount: analysisFeedbacks.filter(
          (f: AnyRow) => f.step_status === "CORRECT",
        ).length,
        incorrectCount: analysisFeedbacks.filter(
          (f: AnyRow) => f.step_status === "INCORRECT",
        ).length,
      }
    : null;

  const allFeedbacks = submissions.flatMap(
    (submission) => submission.tutor_feedback ?? [],
  );

  const started = students.filter((s) => s.status !== "not_started").length;
  const submitted = students.filter(
    (s) => s.status === "submitted" || s.status === "graded",
  ).length;

  return {
    id: rows.id,
    name: rows.name,
    maxScore: rows.max_score,
    status: rows.status,
    totals: {
      students: students.length,
      notStarted: students.length - started,
      started: students.length - submitted,
      submitted,
      hintsUsed: allFeedbacks.filter((f: AnyRow) => f.kind === "hint").length,
    },
    students,
    problemStat,
    errorStats: aggregateErrors(
      toErrorEntries(fromActiveMembers(submissions), {
        id: rows.id,
        name: rows.name,
      }),
    ),
  };
}


export async function getStudentReport(
  teacherId: string,
  memberId: string,
): Promise<StudentReport | null> {
  const service = createServiceClient();

  const { data: member } = await service
    .from("class_members")
    .select(
      "id, display_name, joined_at, is_active, classes!inner(id, name, teacher_id)",
    )
    .eq("id", memberId)
    .maybeSingle();

  if (!member || (member.classes as AnyRow)?.teacher_id !== teacherId) {
    return null;
  }

  const { data: submissions, error } = await service
    .from("submissions")
    .select(
      `${selectSubmissionsWithProcess()}, assignments!inner(id, name, topic, max_score, content, classes(grade))`,
    )
    .eq("member_id", memberId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(`Không tải được hồ sơ học sinh: ${error.message}`);

  const rows: AnyRow[] = submissions ?? [];

  const works: StudentWorkItem[] = rows.map((submission) => {
    const feedbacks = toFeedbackViews(submission.tutor_feedback ?? []);
    const rawEval = submission.submission_evals;
    const evalRow = Array.isArray(rawEval) ? rawEval[0] : rawEval;
    return {
      submissionId: submission.id,
      assignmentId: submission.assignments?.id ?? "",
      assignmentName: submission.assignments?.name ?? "",
      topic: submission.assignments?.topic ?? "",
      maxScore: submission.assignments?.max_score ?? 100,
      submissionStatus: submission.status,
      score: submission.score,
      gradingNote: submission.grading_note ?? "",
      submittedAt: submission.submitted_at,
      problemContent: submission.assignments?.content ?? "",
      answer: submission.answer ?? "",
      feedbacks,
      aiEval: evalRow
        ? {
            score: evalRow.score,
            finalCorrect: Boolean(evalRow.final_correct),
            errors: (evalRow.errors ?? []) as string[],
          }
        : null,
    };
  });

  const allFeedbacks = rows.flatMap(
    (submission) => submission.tutor_feedback ?? [],
  );

  return {
    memberId: member.id,
    displayName: member.display_name,
    className: (member.classes as AnyRow)?.name ?? "",
    joinedAt: member.joined_at,
    isActive: member.is_active,
    works,
    hintUsageTotal: allFeedbacks.filter((f) => f.kind === "hint").length,
    topicStats: aggregateTopics(
      rows.flatMap((row) => toTopicEntries([row], row.assignments)),
    ),
    errorStats: aggregateErrors(toErrorEntries(rows)),
  };
}


export interface DashboardInsights {
  topErrorProblems: Array<{
    problemContent: string;
    assignmentName: string;
    studentCount: number;
  }>;
  errorStats: ErrorStat[];
  topicStats: TopicStat[];
}

export async function getDashboardInsights(
  teacherId: string,
  classId?: string,
): Promise<DashboardInsights> {
  const service = createServiceClient();

  let query = service
    .from("assignments")
    .select(
      `id, name, content, topic, classes(grade),
       submissions(${selectSubmissionsWithProcess()})`,
    )
    .eq("teacher_id", teacherId);
  if (classId) query = query.eq("class_id", classId);

  const { data, error } = await query;

  if (error) throw new Error(`Không tải được phân tích: ${error.message}`);

  const assignments: AnyRow[] = (data ?? []).map((assignment: AnyRow) => ({
    ...assignment,
    submissions: fromActiveMembers(assignment.submissions ?? []),
  }));
  const problemErrors: DashboardInsights["topErrorProblems"] = [];

  for (const assignment of assignments) {
    const studentCount = (assignment.submissions ?? []).filter(
      (submission: AnyRow) =>
        [submission.submission_evals ?? []]
          .flat()
          .some((e: AnyRow) => e.final_correct === false) ||
        (submission.tutor_feedback ?? []).some(
          (f: AnyRow) =>
            f.kind === "step_analysis" && f.step_status === "INCORRECT",
        ),
    ).length;
    if (studentCount > 0 && assignment.content) {
      problemErrors.push({
        problemContent: assignment.content,
        assignmentName: assignment.name,
        studentCount,
      });
    }
  }

  return {
    topicStats: aggregateTopics(
      assignments.flatMap((assignment) =>
        toTopicEntries(assignment.submissions ?? [], assignment),
      ),
    ),
    topErrorProblems: problemErrors
      .sort((a, b) => b.studentCount - a.studentCount)
      .slice(0, 5),
    errorStats: aggregateErrors(
      assignments.flatMap((assignment) =>
        toErrorEntries(assignment.submissions ?? [], assignment as AnyRow),
      ),
    ),
  };
}


export async function setSubmissionScore(
  teacherId: string,
  submissionId: string,
  input: { score: number; note: string },
): Promise<boolean> {
  const service = createServiceClient();

  const { data: owned } = await service
    .from("submissions")
    .select("id, assignments!inner(teacher_id)")
    .eq("id", submissionId)
    .maybeSingle();

  if (!owned || (owned.assignments as AnyRow)?.teacher_id !== teacherId) {
    return false;
  }

  const { error } = await service
    .from("submissions")
    .update({
      score: input.score,
      grading_note: input.note,
      graded_at: new Date().toISOString(),
      status: "graded",
    })
    .eq("id", submissionId);

  if (error) throw new Error(`Không lưu được điểm: ${error.message}`);
  return true;
}
