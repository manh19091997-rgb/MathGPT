import { clientKey, jsonError, jsonOk } from "@/lib/api";
import { chatWithTutor, type TutorChatMessage } from "@/lib/ai/adapter";
import { getCurrentStudent } from "@/lib/auth/studentSession";
import { getTutorContext, getWorkStepId, saveTutorFeedback } from "@/lib/db/tutor";
import { rateLimit } from "@/lib/rateLimit";
import { tutorChatSchema } from "@/lib/validation/schemas";

/**
 * Chat hỏi đáp trực tiếp giữa học sinh và gia sư AI.
 * POST /api/student/tutor/[assignmentId]/chat
 * Body: { questionId, message, history? }
 *
 * Tôn trọng cấu hình giáo viên: tắt AI → không chat; tắt gợi ý →
 * chỉ dẫn ở mức thấp nhất; không tiết lộ đáp án quá cấp cho phép.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ assignmentId: string }> },
) {
  const student = await getCurrentStudent();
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

  const tutorContext = await getTutorContext(
    student,
    assignmentId,
    parsed.data.questionId,
  );
  if (!tutorContext) {
    return jsonError(404, "not_found", "Không tìm thấy câu hỏi này.");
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

  // Gợi ý bị tắt → chat chỉ ở mức định hướng thấp nhất.
  const effectiveLevel = tutorContext.hintsEnabled
    ? tutorContext.maxHintLevel
    : 1;

  const answer = await chatWithTutor({
    questionContent: tutorContext.questionContent,
    studentSteps: parsed.data.history
      ?.filter((item) => item.role === "student")
      .map((item) => item.content) ?? [],
    finalAnswer: "",
    maxHintLevel: effectiveLevel,
    history: (parsed.data.history ?? []) as TutorChatMessage[],
    message: parsed.data.message,
    referenceMaterials: tutorContext.referenceMaterials,
  });

  // Ghi lại cuộc hội thoại cho giáo viên xem (lưu trữ tốt nhất có thể).
  const stepInfo = await getWorkStepId(student, assignmentId, parsed.data.questionId, 1);
  if (stepInfo?.attemptId) {
    await saveTutorFeedback({
      stepId: stepInfo.stepId,
      attemptId: stepInfo.attemptId,
      kind: "explain",
      feedback: {
        stepStatus: "NOT_VERIFIED",
        errorKind: null,
        comment: `Hỏi: ${parsed.data.message}`,
        errorLocation: null,
        explanation: `Đáp: ${answer}`,
        guidingQuestion: null,
        nextHint: null,
        verificationStatus: "unverified",
      },
    }).catch(() => undefined);
  }

  return jsonOk({ answer });
}
