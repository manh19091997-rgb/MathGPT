import { clientKey, jsonError, jsonOk } from "@/lib/api";
import { getCurrentStudent } from "@/lib/auth/studentSession";
import { rateLimit } from "@/lib/rateLimit";
import { requestHint } from "@/lib/tutor/analyze";
import { hintRequestSchema } from "@/lib/validation/schemas";

export async function POST(
  request: Request,
  context: { params: Promise<{ assignmentId: string }> },
) {
  const student = await getCurrentStudent();
  if (!student) {
    return jsonError(401, "unauthorized", "Vui lòng tham gia lớp trước.");
  }

  const limit = rateLimit(clientKey(request, `hint-${student.memberId}`), 30, 60 * 1000);
  if (!limit.ok) {
    return jsonError(
      429,
      "rate_limited",
      `Em gửi quá nhiều yêu cầu, thử lại sau ${limit.retryAfterSeconds} giây nhé.`,
    );
  }

  const { assignmentId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = hintRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_input",
      parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ",
    );
  }

  let result;
  try {
    result = await requestHint(student, {
      assignmentId,
      level: parsed.data.level,
    });
  } catch {
    return jsonError(
      500,
      "server_error",
      "Gia sư gặp trục trặc, em thử lại sau nhé.",
    );
  }

  if (!result.ok) {
    const messages: Record<string, string> = {
      no_context: "Không tìm thấy bài tập này.",
      hints_disabled: "Giáo viên chưa cho phép gợi ý với bài tập này.",
      level_not_allowed:
        "Em chưa được phép xem gợi ý cấp này. Hãy thử cấp thấp hơn nhé!",
      assignment_unavailable: "Bài tập này đã đóng hoặc em đã nộp bài.",
    };
    return jsonError(400, result.reason, messages[result.reason]);
  }

  return jsonOk({ hint: result.hint });
}
