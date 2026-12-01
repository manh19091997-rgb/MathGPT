import { Suspense } from "react";

import AssignmentComposer from "@/components/teacher/AssignmentComposer";
import EmptyState from "@/components/ui/EmptyState";
import { requireTeacher } from "@/lib/auth/teacher";
import { getAssignmentDetailForTeacher } from "@/lib/db/assignments";
import { listClassesForTeacher } from "@/lib/db/classes";
import type { HintLevel, QuestionDraft, SupportConfig } from "@/types/domain";

export const instant = false;

export default function EditAssignmentPage({
  params,
}: {
  params: Promise<{ assignmentId: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-blue-600">Đang tải bài tập…</p>}>
      <EditView params={params} />
    </Suspense>
  );
}

async function EditView({
  params,
}: {
  params: Promise<{ assignmentId: string }>;
}) {
  const { assignmentId } = await params;
  const teacher = await requireTeacher();
  const [detail, classes] = await Promise.all([
    getAssignmentDetailForTeacher(teacher.id, assignmentId),
    listClassesForTeacher(teacher.id),
  ]);

  if (!detail) {
    return (
      <EmptyState
        title="Không tìm thấy bài tập"
        description="Bài tập này không tồn tại hoặc không thuộc quyền quản lý của bạn."
      />
    );
  }

  const hintsRaw: Record<string, string> = detail.hints ?? {};
  const problem: QuestionDraft = {
    content: detail.content,
    type: detail.question_type,
    expectedAnswer: detail.expected_answer,
    referenceSolution: detail.reference_solution,
    gradingGuide: detail.grading_guide,
    commonMistakes: detail.common_mistakes,
    checkMethod: detail.check_method,
    hints: {
      1: hintsRaw["1"] ?? "",
      2: hintsRaw["2"] ?? "",
      3: hintsRaw["3"] ?? "",
      4: hintsRaw["4"] ?? "",
    } as Record<HintLevel, string>,
    problemImagePath: detail.problem_image_path,
    solutionImagePath: detail.solution_image_path,
  };

  const support: SupportConfig = {
    aiEnabled: detail.ai_enabled,
    hintsEnabled: detail.hints_enabled,
    maxHintLevel: detail.max_hint_level as HintLevel,
    showSolutionAfterSubmit: detail.show_solution_after_submit,
    maxAttempts: detail.max_attempts,
    allowEditAfterFeedback: detail.allow_edit_after_feedback,
    answerOpenAt: detail.answer_open_at,
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold text-blue-950">Sửa bài tập</h1>
        <p className="mt-1 text-sm text-blue-700">
          Thay đổi nội dung, đáp án, gợi ý và ảnh. Lịch sử làm bài của học sinh
          vẫn được giữ nguyên.
        </p>
      </div>
      <AssignmentComposer
        classes={classes.map((klass) => ({
          id: klass.id,
          name: klass.name,
          grade: klass.grade,
        }))}
        assignmentId={assignmentId}
        initial={{
          name: detail.name,
          description: detail.description,
          topic: detail.topic,
          startAt: detail.start_at,
          maxScore: detail.max_score,
          support,
          problem,
          className: detail.className,
          referenceMaterials: detail.reference_materials ?? [],
        }}
      />
    </div>
  );
}
