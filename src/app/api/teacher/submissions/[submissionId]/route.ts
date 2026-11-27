import { jsonError, jsonOk } from "@/lib/api";
import { getCurrentTeacher } from "@/lib/auth/teacher";
import { setSubmissionScore } from "@/lib/db/reports";
import { gradeSubmissionSchema } from "@/lib/validation/schemas";

/**
 * Giáo viên xác nhận/điều chỉnh điểm chính thức cho một bài nộp.
 * PATCH /api/teacher/submissions/[submissionId]
 *
 * Nguyên tắc (Phần IX): điểm cuối cùng do GIÁO VIÊN quyết định —
 * AI không bao giờ tự chấm điểm chính thức.
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ submissionId: string }> },
) {
  const teacher = await getCurrentTeacher();
  if (!teacher) return jsonError(401, "unauthorized", "Vui lòng đăng nhập.");

  const { submissionId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = gradeSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_input",
      parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ",
    );
  }

  const done = await setSubmissionScore(teacher.id, submissionId, {
    score: parsed.data.score,
    note: parsed.data.note ?? "",
  });

  if (!done) {
    return jsonError(404, "not_found", "Không tìm thấy bài nộp trong lớp của bạn.");
  }

  return jsonOk({ ok: true });
}
