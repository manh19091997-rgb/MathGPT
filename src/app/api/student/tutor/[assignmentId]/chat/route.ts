import { after } from "next/server";

import { clientKey, jsonError, jsonOk, serverTimer } from "@/lib/api";
import { chatWithTutor, type TutorChatMessage } from "@/lib/ai/adapter";
import { leaks, leaksCalc, leaksIntermediate } from "@/lib/ai/leak";
import { getCurrentStudent } from "@/lib/auth/studentSession";
import { getTutorContext, saveTutorFeedback } from "@/lib/db/tutor";
import { rateLimit } from "@/lib/rateLimit";
import {
  LEAK_CUT,
  pickVariant,
  triageMessage,
  TRIAGE_REPLIES,
} from "@/lib/tutor/triage";
import { verificationNotes } from "@/lib/math/verify";
import { tutorChatSchema } from "@/lib/validation/schemas";
import { wrongResult } from "@/lib/ai/wrongResult";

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

  const effectiveLevel = tutorContext.hintsEnabled
    ? tutorContext.maxHintLevel
    : 1;

  const submissionId = tutorContext.submissionId;
  const answerLines = tutorContext.answer
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const triage = triageMessage(
    parsed.data.message,
    tutorContext.problemContent,
  );
  if (triage) {
    const reply = pickVariant(TRIAGE_REPLIES[triage]);
    const triageFeedback = saveTutorFeedback({
      submissionId,
      kind: "explain",
      feedback: {
        stepStatus: "NOT_VERIFIED",
        errorKind: null,
        comment: `triage:${triage}: ${parsed.data.message.slice(0, 200)}`,
        errorLocation: null,
        explanation: `Câu cố định (không gọi AI): ${reply}`,
        guidingQuestion: null,
        nextHint: null,
        verificationStatus: "unverified",
      },
    }).catch(() => undefined);
    after(() => triageFeedback);
    return jsonOk({ answer: reply });
  }

  const said = [...answerLines, parsed.data.message].join("\n");
  const secretCtx = {
    expectedAnswer: tutorContext.expectedAnswer,
    referenceSolution: tutorContext.referenceSolution,
    problem: tutorContext.problemContent,
    studentWork: answerLines,
  };
  const isLeak = (answer: string): boolean =>
    leaks(answer, secretCtx) ||
    leaksCalc(answer, secretCtx) ||
    leaksIntermediate(answer, secretCtx);

  const wrong = wrongResult(said, {
    expectedAnswer: tutorContext.expectedAnswer,
    referenceSolution: tutorContext.referenceSolution,
    questionContent: tutorContext.problemContent,
  });
  const internalNotes = [
    ...verificationNotes(answerLines, tutorContext.problemContent),
    ...(wrong.length
      ? [
          `Số ${wrong.slice(0, 3).join(", ")} không có trong đáp án/lời giải của bài — nhắc em kiểm tra lại phần đó cho kỹ, KHÔNG nêu kết quả đúng`,
        ]
      : []),
  ];

  const baseCtx = {
    problemContent: tutorContext.problemContent,
    answerLines,
    maxHintLevel: effectiveLevel,
    history: (parsed.data.history ?? []) as TutorChatMessage[],
    internalNotes,
    referenceMaterials: tutorContext.referenceMaterials,
  };

  let answer = await chatWithTutor({
    ...baseCtx,
    message: parsed.data.message,
  });
  timer.mark("ai");

  if (isLeak(answer)) {
    const rewritten = await chatWithTutor({
      ...baseCtx,
      message: `${parsed.data.message}\n\n[Lưu ý nội bộ cho thầy/cô AI: trả lời lại giúp thầy/cô — TUYỆT ĐỐI không nêu số kết quả, không viết phép tính ra kết quả bí mật; chỉ dùng lời.]`,
    }).catch(() => "");
    answer =
      rewritten && !isLeak(rewritten) ? rewritten : pickVariant(LEAK_CUT);
    timer.mark("ai_rewrite");
    const leakAnswer = answer;
    after(() =>
      saveTutorFeedback({
        submissionId,
        kind: "explain",
        feedback: {
          stepStatus: "NOT_VERIFIED",
          errorKind: null,
          comment: "answer_leak_blocked: câu trả lời AI nêu số bí mật.",
          errorLocation: null,
          explanation: leakAnswer,
          guidingQuestion: null,
          nextHint: null,
          verificationStatus: "unverified",
        },
      }).catch(() => undefined),
    );
  }

  const finalAnswer = answer;
  after(() =>
    saveTutorFeedback({
      submissionId,
      kind: "explain",
      feedback: {
        stepStatus: "NOT_VERIFIED",
        errorKind: null,
        comment: `Hỏi: ${parsed.data.message}`,
        errorLocation: null,
        explanation: `Đáp: ${finalAnswer}`,
        guidingQuestion: null,
        nextHint: null,
        verificationStatus: "unverified",
      },
    }).catch(() => undefined),
  );

  const response = jsonOk({ answer });
  response.headers.set("Server-Timing", timer.header());
  return response;
}
