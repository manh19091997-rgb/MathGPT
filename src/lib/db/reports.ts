import "server-only";

import { createServiceClient } from "@/lib/supabase/server";

/**
 * Tầng truy cập dữ liệu báo cáo giáo viên (Phần X – đặc tả).
 *
 * Mọi hàm kiểm tra quyền sở hữu qua teacher_id.
 * Nguyên tắc sư phạm: dữ liệu báo cáo mô tả QUÁ TRÌNH — không đưa
 * kết luận về năng lực học sinh chỉ từ một bài làm đơn lẻ.
 */

// ===================== Kiểu dữ liệu báo cáo =====================

export interface AssignmentReportStudent {
  submissionId: string;
  memberId: string;
  displayName: string;
  status: string;
  score: number | null;
  gradingNote: string;
  submittedAt: string | null;
  stepCount: number;
  hintCount: number;
  feedbackCount: number;
}

export interface QuestionStat {
  questionId: string;
  position: number;
  content: string;
  analyzedSteps: number;
  correctSteps: number;
  incorrectSteps: number;
}

export interface AssignmentReport {
  id: string;
  name: string;
  maxScore: number;
  status: string;
  dueAt: string | null;
  totals: {
    students: number;
    notStarted: number;
    started: number;
    submitted: number;
    hintsUsed: number;
  };
  students: AssignmentReportStudent[];
  questionStats: QuestionStat[];
  errorKinds: Array<{ kind: string; count: number }>;
}

export interface StudentWorkStepView {
  content: string;
  feedbacks: Array<{
    kind: string;
    stepStatus: string;
    errorKind: string | null;
    comment: string;
    guidingQuestion: string;
    hintLevelUsed: number | null;
    createdAt: string;
  }>;
}

export interface StudentWorkQuestionView {
  content: string;
  finalAnswer: string;
  status: string;
  steps: StudentWorkStepView[];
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
  questions: StudentWorkQuestionView[];
}

export interface StudentReport {
  memberId: string;
  displayName: string;
  className: string;
  joinedAt: string;
  isActive: boolean;
  works: StudentWorkItem[];
  hintUsageTotal: number;
  errorKindCounts: Array<{ kind: string; count: number }>;
  reviewTopics: string[];
}

// ===================== Truy vấn chung =====================

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = any;

/** Truy vấn bài nộp kèm toàn bộ dữ liệu quá trình (bước, phản hồi). */
function selectSubmissionsWithProcess() {
  return `id, status, score, grading_note, submitted_at, created_at,
    class_members(id, display_name, joined_at, is_active),
    question_attempts(id, question_id, final_answer, status,
      questions(content),
      work_steps(id, position, content),
      tutor_feedback(kind, step_status, error_kind, comment, guiding_question, next_hint, hint_level_used, created_at)
    )`;
}

/** Đếm các loại lỗi từ danh sách phản hồi. */
function countErrorKinds(feedbacks: AnyRow[]): Array<{ kind: string; count: number }> {
  const counts = new Map<string, number>();
  for (const feedback of feedbacks) {
    if (feedback.error_kind) {
      counts.set(feedback.error_kind, (counts.get(feedback.error_kind) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([kind, count]) => ({ kind, count }))
    .sort((a, b) => b.count - a.count);
}

// ===================== Báo cáo một bài tập =====================

/**
 * Báo cáo chi tiết một bài tập: tiến độ từng học sinh, câu hỏi
 * sai nhiều, lỗi sai phổ biến.
 */
export async function getAssignmentReport(
  teacherId: string,
  assignmentId: string,
): Promise<AssignmentReport | null> {
  const service = createServiceClient();

  const { data, error } = await service
    .from("assignments")
    .select(
      `id, name, max_score, status, due_at,
       questions(id, position, content),
       submissions(${selectSubmissionsWithProcess()})`,
    )
    .eq("id", assignmentId)
    .eq("teacher_id", teacherId)
    .maybeSingle();

  if (error) throw new Error(`Không tải được báo cáo: ${error.message}`);
  if (!data) return null;

  const rows = data as AnyRow;
  const submissions: AnyRow[] = rows.submissions ?? [];

  // ---- Tiến độ từng học sinh ----
  const students: AssignmentReportStudent[] = submissions
    .map((submission) => {
      const attempts: AnyRow[] = submission.question_attempts ?? [];
      const feedbacks = attempts.flatMap((attempt) => attempt.tutor_feedback ?? []);
      const steps = attempts.flatMap((attempt) => attempt.work_steps ?? []);
      return {
        submissionId: submission.id,
        memberId: submission.class_members?.id ?? "",
        displayName: submission.class_members?.display_name ?? "",
        status: submission.status,
        score: submission.score,
        gradingNote: submission.grading_note ?? "",
        submittedAt: submission.submitted_at,
        stepCount: steps.length,
        hintCount: feedbacks.filter((f) => f.kind === "hint").length,
        feedbackCount: feedbacks.filter((f) => f.kind === "step_analysis").length,
      };
    })
    .sort((a, b) => a.displayName.localeCompare(b.displayName, "vi"));

  // ---- Thống kê theo câu hỏi ----
  const questionStats: QuestionStat[] = (rows.questions ?? [])
    .map((question: AnyRow) => {
      const attempts: AnyRow[] = submissions.flatMap((submission) =>
        (submission.question_attempts ?? []).filter(
          (attempt: AnyRow) => attempt.question_id === question.id,
        ),
      );
      const feedbacks = attempts
        .flatMap((attempt) => attempt.tutor_feedback ?? [])
        .filter((feedback: AnyRow) => feedback.kind === "step_analysis");
      return {
        questionId: question.id,
        position: question.position,
        content: question.content,
        analyzedSteps: feedbacks.length,
        correctSteps: feedbacks.filter((f: AnyRow) => f.step_status === "CORRECT").length,
        incorrectSteps: feedbacks.filter((f: AnyRow) => f.step_status === "INCORRECT").length,
      };
    })
    .sort((a: QuestionStat, b: QuestionStat) => a.position - b.position);

  // ---- Lỗi sai phổ biến ----
  const allFeedbacks = submissions.flatMap((submission) =>
    (submission.question_attempts ?? []).flatMap(
      (attempt: AnyRow) => attempt.tutor_feedback ?? [],
    ),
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
    dueAt: rows.due_at,
    totals: {
      students: students.length,
      notStarted: students.length - started,
      started: students.length - submitted,
      submitted,
      hintsUsed: allFeedbacks.filter((f: AnyRow) => f.kind === "hint").length,
    },
    students,
    questionStats,
    errorKinds: countErrorKinds(allFeedbacks),
  };
}

// ===================== Chi tiết một học sinh =====================

/**
 * Hồ sơ học sinh: toàn bộ lịch sử làm bài, các bước sai, gợi ý đã
 * dùng, kiến thức cần ôn tập.
 */
export async function getStudentReport(
  teacherId: string,
  memberId: string,
): Promise<StudentReport | null> {
  const service = createServiceClient();

  // Kiểm tra quyền sở hữu: học sinh phải thuộc lớp của giáo viên.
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
      `${selectSubmissionsWithProcess()}, assignments!inner(id, name, topic, max_score)`,
    )
    .eq("member_id", memberId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(`Không tải được hồ sơ học sinh: ${error.message}`);

  const rows: AnyRow[] = submissions ?? [];
  const allFeedbacks = rows.flatMap((submission) =>
    (submission.question_attempts ?? []).flatMap(
      (attempt: AnyRow) => attempt.tutor_feedback ?? [],
    ),
  );

  const works: StudentWorkItem[] = rows.map((submission) => ({
    submissionId: submission.id,
    assignmentId: submission.assignments?.id ?? "",
    assignmentName: submission.assignments?.name ?? "",
    topic: submission.assignments?.topic ?? "",
    maxScore: submission.assignments?.max_score ?? 100,
    submissionStatus: submission.status,
    score: submission.score,
    gradingNote: submission.grading_note ?? "",
    submittedAt: submission.submitted_at,
    questions: (submission.question_attempts ?? [])
      .map((attempt: AnyRow) => ({
        content: attempt.questions?.content ?? "",
        finalAnswer: attempt.final_answer ?? "",
        status: attempt.status,
        steps: (attempt.work_steps ?? [])
          .slice()
          .sort((a: AnyRow, b: AnyRow) => a.position - b.position)
          .map((step: AnyRow) => ({
            content: step.content,
            feedbacks: (step.tutor_feedback ?? [])
              .filter((f: AnyRow) => f.kind === "step_analysis")
              .map((f: AnyRow) => ({
                kind: f.kind,
                stepStatus: f.step_status,
                errorKind: f.error_kind,
                comment: f.comment,
                guidingQuestion: f.guiding_question,
                hintLevelUsed: f.hint_level_used,
                createdAt: f.created_at,
              })),
          })),
      }))
      .filter((question: StudentWorkQuestionView) => question.content.length > 0),
  }));

  // ---- Kiến thức cần ôn tập: chủ đề có bước làm bị đánh giá sai ----
  const reviewTopics = new Set<string>();
  rows.forEach((submission) => {
    const hasError = (submission.question_attempts ?? []).some((attempt: AnyRow) =>
      (attempt.tutor_feedback ?? []).some(
        (f: AnyRow) => f.kind === "step_analysis" && f.step_status === "INCORRECT",
      ),
    );
    const topic = submission.assignments?.topic ?? "";
    if (hasError && topic) reviewTopics.add(topic);
  });

  return {
    memberId: member.id,
    displayName: member.display_name,
    className: (member.classes as AnyRow)?.name ?? "",
    joinedAt: member.joined_at,
    isActive: member.is_active,
    works,
    hintUsageTotal: allFeedbacks.filter((f) => f.kind === "hint").length,
    errorKindCounts: countErrorKinds(allFeedbacks),
    reviewTopics: [...reviewTopics],
  };
}

// ===================== Tổng quan dashboard =====================

export interface DashboardInsights {
  topErrorQuestions: Array<{
    questionContent: string;
    assignmentName: string;
    incorrectSteps: number;
    analyzedSteps: number;
  }>;
  errorKinds: Array<{ kind: string; count: number }>;
  totalHintsUsed: number;
}

/**
 * Phân tích lỗi sai toàn bộ dữ liệu của giáo viên (dashboard).
 */
export async function getDashboardInsights(
  teacherId: string,
): Promise<DashboardInsights> {
  const service = createServiceClient();

  const { data, error } = await service
    .from("assignments")
    .select(
      `id, name,
       questions(id, content),
       submissions(${selectSubmissionsWithProcess()})`,
    )
    .eq("teacher_id", teacherId);

  if (error) throw new Error(`Không tải được phân tích: ${error.message}`);

  const assignments: AnyRow[] = data ?? [];
  const allFeedbacks: AnyRow[] = [];
  const questionErrors: DashboardInsights["topErrorQuestions"] = [];

  for (const assignment of assignments) {
    const submissions: AnyRow[] = assignment.submissions ?? [];
    const attempts: AnyRow[] = submissions.flatMap(
      (submission) => submission.question_attempts ?? [],
    );

    // Gom toàn bộ phản hồi (cho thống kê lỗi + gợi ý).
    for (const attempt of attempts) {
      for (const feedback of attempt.tutor_feedback ?? []) {
        allFeedbacks.push(feedback);
      }
    }

    // Câu hỏi có bước làm bị đánh giá sai.
    for (const question of assignment.questions ?? []) {
      const feedbacks = attempts
        .filter((attempt) => attempt.question_id === question.id)
        .flatMap((attempt) => attempt.tutor_feedback ?? [])
        .filter((f: AnyRow) => f.kind === "step_analysis");

      const incorrect = feedbacks.filter((f) => f.step_status === "INCORRECT").length;
      if (incorrect > 0) {
        questionErrors.push({
          questionContent: question.content,
          assignmentName: assignment.name,
          incorrectSteps: incorrect,
          analyzedSteps: feedbacks.length,
        });
      }
    }
  }

  return {
    topErrorQuestions: questionErrors
      .sort((a, b) => b.incorrectSteps - a.incorrectSteps)
      .slice(0, 5),
    errorKinds: countErrorKinds(allFeedbacks),
    totalHintsUsed: allFeedbacks.filter((f) => f.kind === "hint").length,
  };
}

// ===================== Chấm điểm chính thức =====================

/**
 * Giáo viên xác nhận/điều chỉnh điểm chính thức cho một bài nộp.
 * Chỉ chủ sở hữu bài tập mới được chấm.
 */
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
