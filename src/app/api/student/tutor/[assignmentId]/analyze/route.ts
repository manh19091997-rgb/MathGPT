import { clientKey, jsonError, jsonOk, serverTimer } from "@/lib/api";
import { getCurrentStudent } from "@/lib/auth/studentSession";
import { rateLimit } from "@/lib/rateLimit";
import { analyzeStudentAnswer } from "@/lib/tutor/analyze";
import { analyzeAnswerRequestSchema } from "@/lib/validation/schemas";

export async function POST(
  request: Request,
  context: { params: Promise<{ assignmentId: string }> },
) {
  const timer = serverTimer();
  const student = await getCurrentStudent();
  timer.mark("session");
  if (!student) {
    return jsonError(401, "unauthorized", "Vui lòng tham gia lớp trước.");
  }

  const limit = rateLimit(
    clientKey(request, `tutor-${student.memberId}`),
    20,
    60 * 1000,
  );
  if (!limit.ok) {
    return jsonError(
      429,
      "rate_limited",
      `Em gửi quá nhiều yêu cầu, thử lại sau ${limit.retryAfterSeconds} giây nhé.`,
    );
  }

  const { assignmentId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = analyzeAnswerRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_input",
      parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ",
    );
  }

  let result;
  try {
    result = await analyzeStudentAnswer(
      student,
      {
        assignmentId,
        answer: parsed.data.answer,
      },
      timer,
    );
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
      already_submitted: "Bài đã nộp rồi, em không thể gửi thêm bài làm.",
      assignment_unavailable: "Bài tập này không tồn tại hoặc đã đóng.",
    };
    return jsonError(400, result.reason, messages[result.reason]);
  }

  const response = jsonOk({
    feedback: result.result.feedback,
    aiUsed: result.result.aiUsed,
  });
  response.headers.set("Server-Timing", timer.header());
  return response;
}
