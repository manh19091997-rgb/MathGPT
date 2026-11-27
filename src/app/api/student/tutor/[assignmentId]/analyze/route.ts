import { clientKey, jsonError, jsonOk } from "@/lib/api";
import { getCurrentStudent } from "@/lib/auth/studentSession";
import { rateLimit } from "@/lib/rateLimit";
import { analyzeStudentStep } from "@/lib/tutor/analyze";
import { analyzeStepRequestSchema } from "@/lib/validation/schemas";

/**
 * Gia sư AI phân tích một bước giải của học sinh.
 * POST /api/student/tutor/analyze
 * Body: { questionId, steps: [{content}], stepIndex }
 *
 * AI chỉ phân tích và hướng dẫn — không tự quyết định điểm số
 * và không tiết lộ đáp án vượt quá cấp gợi ý cho phép.
 * Có giới hạn tốc độ gọi AI (Phần XII).
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ assignmentId: string }> },
) {
  const student = await getCurrentStudent();
  if (!student) {
    return jsonError(401, "unauthorized", "Vui lòng tham gia lớp trước.");
  }

  // Giới hạn tốc độ gọi AI: 20 lần / phút / học sinh.
  const limit = rateLimit(clientKey(request, `tutor-${student.memberId}`), 20, 60 * 1000);
  if (!limit.ok) {
    return jsonError(
      429,
      "rate_limited",
      `Em gửi quá nhiều yêu cầu, thử lại sau ${limit.retryAfterSeconds} giây nhé.`,
    );
  }

  const { assignmentId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = analyzeStepRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_input",
      parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ",
    );
  }

  let result;
  try {
    result = await analyzeStudentStep(student, {
      assignmentId,
      questionId: parsed.data.questionId,
      steps: parsed.data.steps.map((step) => ({ content: step.content })),
      stepIndex: parsed.data.stepIndex,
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
      no_context: "Không tìm thấy câu hỏi này.",
      already_submitted: "Bài đã nộp rồi, em không thể gửi thêm bước.",
      assignment_unavailable: "Bài tập này không tồn tại hoặc đã đóng.",
      step_not_found: "Không tìm thấy bước giải, em lưu tiến độ rồi thử lại nhé.",
    };
    return jsonError(400, result.reason, messages[result.reason]);
  }

  return jsonOk({
    feedback: result.result.feedback,
    aiUsed: result.result.aiUsed,
  });
}
