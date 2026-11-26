import { jsonError, jsonOk } from "@/lib/api";
import { getCurrentStudent } from "@/lib/auth/studentSession";
import { saveProgressForStudent } from "@/lib/db/submissions";
import { saveProgressSchema } from "@/lib/validation/schemas";

/**
 * Lưu tiến độ làm bài của học sinh (từng bước giải, câu trả lời).
 * POST /api/student/submissions/[assignmentId]/save
 *
 * Chỉ lưu vào bài nộp CỦA CHÍNH học sinh trong phiên hiện tại.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ assignmentId: string }> },
) {
  const student = await getCurrentStudent();
  if (!student) {
    return jsonError(401, "unauthorized", "Vui lòng tham gia lớp trước.");
  }

  const { assignmentId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = saveProgressSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_input",
      parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ",
    );
  }

  const result = await saveProgressForStudent(
    student,
    assignmentId,
    parsed.data.questions.map((question) => ({
      questionId: question.questionId,
      finalAnswer: question.finalAnswer ?? "",
      steps: question.steps.map((step) => ({ content: step.content })),
    })),
  );

  if (result === "already_submitted") {
    return jsonError(
      400,
      "already_submitted",
      "Bài đã nộp rồi, em không thể sửa nữa.",
    );
  }
  if (result === "assignment_unavailable") {
    return jsonError(
      400,
      "assignment_unavailable",
      "Bài tập này không tồn tại hoặc đã đóng.",
    );
  }

  return jsonOk({ ok: true });
}
