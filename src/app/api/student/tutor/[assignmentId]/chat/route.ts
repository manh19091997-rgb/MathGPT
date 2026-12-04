import { clientKey, jsonError, jsonOk, serverTimer } from "@/lib/api";
import type { TutorChatMessage } from "@/lib/ai/adapter";
import { getCurrentStudent } from "@/lib/auth/studentSession";
import { getTutorContext } from "@/lib/db/tutor";
import { rateLimit } from "@/lib/rateLimit";
import { answerTutorChat } from "@/lib/tutor/chat";
import { tutorChatSchema } from "@/lib/validation/schemas";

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
    clientKey(request, `chat-${student.memberId}`),
    20,
    60 * 1000,
  );
  if (!limit.ok) {
    return jsonError(
      429,
      "rate_limited",
      `Em gửi quá nhiều câu hỏi, thử lại sau ${limit.retryAfterSeconds} giây nhé.`,
    );
  }

  const { assignmentId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = tutorChatSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_input",
      parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ",
    );
  }

  const tutorContext = await getTutorContext(student, assignmentId);
  timer.mark("context");
  if (!tutorContext) {
    return jsonError(404, "not_found", "Không tìm thấy bài tập này.");
  }
  if (tutorContext.submitted) {
    return jsonError(
      400,
      "already_submitted",
      "Bài đã nộp rồi — em không thể chat với gia sư về bài này nữa.",
    );
  }
  if (!tutorContext.aiEnabled) {
    return jsonError(
      403,
      "ai_disabled",
      "Giáo viên chưa bật gia sư AI cho bài tập này.",
    );
  }

  const { answer } = await answerTutorChat(
    tutorContext,
    {
      message: parsed.data.message,
      history: (parsed.data.history ?? []) as TutorChatMessage[],
    },
    timer,
  );

  const response = jsonOk({ answer });
  response.headers.set("Server-Timing", timer.header());
  return response;
}
