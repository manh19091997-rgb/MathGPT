import "server-only";

import { after } from "next/server";

import type { ServerTimer } from "@/lib/api";
import {
  analyzeAnswerWithAI,
  buildFallbackFeedback,
  isAIConfigured,
  reconcileFeedback,
  type TutorFeedback,
} from "@/lib/ai/adapter";
import {
  applyAnswerOnlyFeedback,
  applyMissingConclusion,
  isAnswerOnlyWork,
} from "@/lib/ai/feedback";
import type { CurrentStudent } from "@/lib/auth/studentSession";
import {
  countUnfinishedAttempts,
  getSubmissionId,
  getTutorContext,
  saveTutorFeedback,
} from "@/lib/db/tutor";
import { saveProgressForStudent } from "@/lib/db/submissions";
import { dropLeakingSentences, stripAnswerLeak } from "@/lib/ai/leakGuard";
import { analyzeAnswerText } from "@/lib/math/verify";
import {
  applyExpectedAnswer,
  askForUnknownMeaning,
} from "@/lib/tutor/expectedVerdict";
import { lineFacts } from "@/lib/tutor/facts";

const ANSWER_ONLY_NOTE =
  "Em CHỈ ghi đáp số, CHƯA đặt ẩn, chưa lập phương trình, chưa viết bước nào — KHÔNG khen các việc đó, bỏ mục PHẦN ĐÚNG.";

export interface AnalyzeResult {
  feedback: TutorFeedback;
  aiUsed: boolean;
}

export async function analyzeStudentAnswer(
  student: CurrentStudent,
  input: { assignmentId: string; answer: string },
  timer?: ServerTimer,
): Promise<
  | { ok: true; result: AnalyzeResult }
  | {
      ok: false;
      reason: "no_context" | "already_submitted" | "assignment_unavailable";
    }
> {
  const context = await getTutorContext(student, input.assignmentId);
  timer?.mark("context");
  if (!context) return { ok: false, reason: "no_context" };
  if (context.submitted) return { ok: false, reason: "already_submitted" };
  if (!context.assignmentOpen) {
    return { ok: false, reason: "assignment_unavailable" };
  }

  const { lines, errorLine, verification, notes, askUnknownMeaning } =
    applyExpectedAnswer(
      analyzeAnswerText(input.answer, context.problemContent),
      context.expectedAnswer,
    );

  const saveP = saveProgressForStudent(
    student,
    input.assignmentId,
    input.answer,
  );
  void saveP.catch(() => {});

  const idP = context.submissionId
    ? Promise.resolve(context.submissionId)
    : saveP.then((result) =>
        result === "ok" ? getSubmissionId(student, input.assignmentId) : null,
      );

  const errorRepeatCount = context.submissionId
    ? await countUnfinishedAttempts(context.submissionId, input.answer).catch(
        () => 0,
      )
    : 0;
  timer?.mark("count");

  let feedback: TutorFeedback;
  let aiUsed = false;

  if (isAIConfigured()) {
    try {
      feedback = await analyzeAnswerWithAI({
        problemContent: context.problemContent,
        expectedAnswer: context.expectedAnswer,
        referenceSolution: context.referenceSolution,
        gradingGuide: context.gradingGuide,
        commonMistakes: context.commonMistakes,
        lines,
        errorLine,
        verification,
        errorRepeatCount,
        grade: context.grade,
        maxHintLevel: Math.min(context.maxHintLevel, 3, errorRepeatCount + 1),
        lineFacts: [
          ...lineFacts(lines, context.problemContent),
          ...notes,
          ...(isAnswerOnlyWork(lines) ? [ANSWER_ONLY_NOTE] : []),
        ],
      });
      aiUsed = true;
    } catch {
      feedback = buildFallbackFeedback(verification, errorLine);
    }
  } else {
    feedback = buildFallbackFeedback(verification, errorLine);
  }
  timer?.mark("ai");

  feedback = reconcileFeedback(feedback, verification);
  feedback = applyAnswerOnlyFeedback(feedback, verification, lines);
  feedback = applyMissingConclusion(
    feedback,
    verification,
    lines,
    context.problemContent,
  );
  if (askUnknownMeaning) feedback = askForUnknownMeaning(feedback);
  feedback = stripAnswerLeak(
    feedback,
    [context.problemContent, ...lines].join("\n"),
    {
      expectedAnswer: context.expectedAnswer,
      studentLines: lines.join("\n"),
    },
  );
  feedback = dropLeakingSentences(feedback, {
    expectedAnswer: context.expectedAnswer,
    referenceSolution: context.referenceSolution,
    problem: context.problemContent,
    studentWork: lines,
  });

  const saveResult = await saveP;
  if (saveResult === "already_submitted") {
    return { ok: false, reason: "already_submitted" };
  }
  if (saveResult === "assignment_unavailable") {
    return { ok: false, reason: "assignment_unavailable" };
  }

  const submissionId = await idP;
  timer?.mark("save");
  if (!submissionId) return { ok: false, reason: "no_context" };

  const savedFeedback = feedback;
  after(() =>
    saveTutorFeedback({
      submissionId,
      kind: "step_analysis",
      feedback: savedFeedback,
      aiUsed,
      answer: input.answer,
    }),
  );

  return { ok: true, result: { feedback, aiUsed } };
}

export interface HintResult {
  level: number;
  content: string;
  teacherAuthored: boolean;
}

export async function requestHint(
  student: CurrentStudent,
  input: { assignmentId: string; level: number },
): Promise<
  | { ok: true; hint: HintResult }
  | {
      ok: false;
      reason:
        | "no_context"
        | "hints_disabled"
        | "level_not_allowed"
        | "assignment_unavailable";
    }
> {
  const context = await getTutorContext(student, input.assignmentId);
  if (!context) return { ok: false, reason: "no_context" };

  if (context.submitted) {
    return { ok: false, reason: "assignment_unavailable" };
  }

  if (!context.hintsEnabled) {
    return { ok: false, reason: "hints_disabled" };
  }

  if (input.level > context.maxHintLevel) {
    return { ok: false, reason: "level_not_allowed" };
  }

  const content = context.hints[input.level]?.trim();
  const hintContent =
    content && content.length > 0
      ? content
      : "Giáo viên chưa soạn gợi ý cho cấp này. Em thử tự suy nghĩ thêm nhé!";

  const submissionId = context.submissionId;

  after(() =>
    saveTutorFeedback({
      submissionId,
      kind: "hint",
      feedback: {
        stepStatus: "NOT_VERIFIED",
        errorKind: null,
        comment: `Học sinh xin gợi ý cấp ${input.level}.`,
        errorLocation: null,
        explanation: null,
        guidingQuestion: null,
        nextHint: hintContent,
        verificationStatus: "unverified",
      },
      hintLevelUsed: input.level,
    }).catch(() => {}),
  );

  return {
    ok: true,
    hint: {
      level: input.level,
      content: hintContent,
      teacherAuthored: Boolean(content),
    },
  };
}
