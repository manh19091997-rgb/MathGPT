import { jsonError, jsonOk } from "@/lib/api";
import { getCurrentStudent } from "@/lib/auth/studentSession";
import { submitAssignmentForStudent } from "@/lib/db/submissions";

/**
 * Nộp bài tập.
 * POST /api/student/submissions/[assignmentId]/submit
 *
 * Chỉ nộp được bài của chính học sinh trong phiên hiện tại;
 * bài đã nộp không thể sửa hay nộp lại.
 */
export async function POST(
  _request: Request,
  context: { params: Promise<{ assignmentId: string }> },
) {
  const student = await getCurrentStudent();
  if (!student) {
    return jsonError(401, "unauthorized", "Vui lòng tham gia lớp trước.");
  }

  const { assignmentId } = await context.params;
  const result = await submitAssignmentForStudent(student, assignmentId);

  if (result === "already_submitted") {
    return jsonError(400, "already_submitted", "Em đã nộp bài này rồi.");
  }
  if (result === "no_work") {
    return jsonError(
      400,
      "no_work",
      "Em cần nhập lời giải trước khi nộp bài.",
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
