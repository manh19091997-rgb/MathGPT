import "server-only";

import { after } from "next/server";

import type { ServerTimer } from "@/lib/api";
import { chatWithTutor, type TutorChatMessage } from "@/lib/ai/adapter";
import { dropLeakingText, isLeaking } from "@/lib/ai/leakGuard";
import { wrongResult } from "@/lib/ai/wrongResult";
import { saveTutorFeedback, type TutorContext } from "@/lib/db/tutor";
import { lineFacts } from "@/lib/tutor/facts";
import {
  LEAK_CUT,
  pickVariant,
  triageMessage,
  TRIAGE_REPLIES,
} from "@/lib/tutor/triage";

export interface TutorChatReply {
  answer: string;
  source: "triage" | "ai" | "trimmed" | "ai_rewrite" | "leak_cut";
}

const MIN_TRIMMED_WORDS = 8;

const CONFUSED = /(?:chưa|không|ko|k)\s+hiểu/i;
const CONFUSED_NOTE =
  "Em đang chưa hiểu: BẮT BUỘC giải thích bằng một ví dụ nhỏ CÙNG DẠNG với điều em đang hỏi nhưng dùng số KHÁC HẲN đề bài (hỏi về chuyển vế → ví dụ x + 4 = 9; hỏi về chia để tìm x → ví dụ 2x = 8), không dùng lại số hay phép tính của đề, rồi mới hỏi em áp dụng vào bài.";

function saveExplain(
  submissionId: TutorContext["submissionId"],
  comment: string,
  explanation: string,
): void {
  after(() =>
    saveTutorFeedback({
      submissionId,
      kind: "explain",
      feedback: {
        stepStatus: "NOT_VERIFIED",
        errorKind: null,
        comment,
        errorLocation: null,
        explanation,
        guidingQuestion: null,
        nextHint: null,
        verificationStatus: "unverified",
      },
    }).catch(() => undefined),
  );
}

export async function answerTutorChat(
  tutorContext: TutorContext,
  input: { message: string; history: TutorChatMessage[] },
  timer?: ServerTimer,
): Promise<TutorChatReply> {
  const submissionId = tutorContext.submissionId;
  const answerLines = tutorContext.answer
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const triage = triageMessage(input.message, tutorContext.problemContent);
  if (triage) {
    const reply = pickVariant(TRIAGE_REPLIES[triage]);
    saveExplain(
      submissionId,
      `triage:${triage}: ${input.message.slice(0, 200)}`,
      `Câu cố định (không gọi AI): ${reply}`,
    );
    return { answer: reply, source: "triage" };
  }

  const said = [...answerLines, input.message].join("\n");
  const secretCtx = {
    expectedAnswer: tutorContext.expectedAnswer,
    referenceSolution: tutorContext.referenceSolution,
    problem: tutorContext.problemContent,
    studentWork: answerLines,
  };
  const maxHintLevel = tutorContext.hintsEnabled
    ? tutorContext.maxHintLevel
    : 1;
  const isLeak = (answer: string): boolean =>
    maxHintLevel < 4 && isLeaking(answer, secretCtx);
  const usable = (text: string | null): text is string =>
    text !== null && text.split(/\s+/).length >= MIN_TRIMMED_WORDS;

  const wrong = wrongResult(said, {
    expectedAnswer: tutorContext.expectedAnswer,
    referenceSolution: tutorContext.referenceSolution,
    questionContent: tutorContext.problemContent,
  });
  const internalNotes = [
    ...lineFacts(answerLines, tutorContext.problemContent),
    ...(CONFUSED.test(input.message) ? [CONFUSED_NOTE] : []),
    ...(wrong.length
      ? [
          `Số ${wrong.slice(0, 3).join(", ")} không có trong đáp án/lời giải của bài — nhắc em kiểm tra lại phần đó cho kỹ, KHÔNG nêu kết quả đúng`,
        ]
      : []),
  ];

  const baseCtx = {
    problemContent: tutorContext.problemContent,
    answerLines,
    maxHintLevel,
    history: input.history,
    internalNotes,
    referenceMaterials: tutorContext.referenceMaterials,
  };

  let answer = await chatWithTutor({ ...baseCtx, message: input.message });
  let source: TutorChatReply["source"] = "ai";
  timer?.mark("ai");

  if (isLeak(answer)) {
    const trimmed = dropLeakingText(answer, secretCtx);
    if (usable(trimmed)) {
      answer = trimmed;
      source = "trimmed";
    } else {
      const rewritten = await chatWithTutor({
        ...baseCtx,
        message: `${input.message}\n\n[Lưu ý nội bộ cho thầy/cô AI: trả lời lại giúp thầy/cô — TUYỆT ĐỐI không nêu số kết quả, không viết phép tính ra kết quả bí mật; chỉ dùng lời.]`,
      }).catch(() => "");
      const rewrittenSafe = isLeak(rewritten)
        ? dropLeakingText(rewritten, secretCtx)
        : rewritten;
      answer = usable(rewrittenSafe) ? rewrittenSafe : pickVariant(LEAK_CUT);
      source = usable(rewrittenSafe) ? "ai_rewrite" : "leak_cut";
      timer?.mark("ai_rewrite");
    }
    saveExplain(
      submissionId,
      "answer_leak_blocked: câu trả lời AI nêu số bí mật.",
      answer,
    );
  }

  saveExplain(submissionId, `Hỏi: ${input.message}`, `Đáp: ${answer}`);
  return { answer, source };
}
