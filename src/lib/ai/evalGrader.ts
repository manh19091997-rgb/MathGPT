import "server-only";

import { z } from "zod";

import {
  evalSystem,
  filterErrors,
  resolveEvalError,
  resolveFinalCorrect,
} from "@/lib/ai/evalRules";
import { TUTOR_ERROR_KINDS } from "@/lib/ai/feedback";
import { lowerGradeRule } from "@/lib/ai/gradeRule";
import { chatJSON } from "@/lib/ai/vision";
import { verifyFinalAnswer } from "@/lib/math/verify";
import type { CurrentStudent } from "@/lib/auth/studentSession";
import { createServiceClient } from "@/lib/supabase/server";

const evalSchema = z.object({
  score: z.number().min(0).max(10),
  final_correct: z.boolean(),
  errors: z.array(z.string()),
  error_kind: z.enum(TUTOR_ERROR_KINDS).nullable(),
  error_location: z.string().nullable(),
});

const EVAL_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    score: { type: "number" },
    final_correct: { type: "boolean" },
    errors: { type: "array", items: { type: "string" } },
    error_kind: { type: ["string", "null"], enum: [...TUTOR_ERROR_KINDS, null] },
    error_location: { type: ["string", "null"] },
  },
  required: [
    "score",
    "final_correct",
    "errors",
    "error_kind",
    "error_location",
  ],
  additionalProperties: false,
};

export interface GradableAssignment {
  content: string;
  expected_answer: string;
  common_mistakes: string | null;
  reference_solution: string | null;
  grading_guide: string | null;
  grade?: number;
}

export async function evaluateAnswer(
  assignment: GradableAssignment,
  answer: string,
) {
  const workBlock = `Đề: ${assignment.content}\nBài làm:\n${answer}`;
  const commonMistakes = assignment.common_mistakes ?? "";

  const verifications: Array<{ status: string; definiteError: boolean }> = [];
  const answerLines = answer
    .split(/\r?\n/)
    .map((line: string) => line.trim())
    .filter((line: string) => line.length > 0);
  const finalLine = answerLines[answerLines.length - 1];
  if (finalLine) {
    verifications.push(
      verifyFinalAnswer({
        questionText: assignment.content,
        finalAnswer: finalLine,
      }),
    );
  }

  const evaluated = await chatJSON(
    [
      {
        role: "system",
        content: `${evalSystem({
          content: assignment.content,
          expectedAnswer: assignment.expected_answer,
          commonMistakes,
          referenceSolution: assignment.reference_solution ?? "",
          gradingGuide: assignment.grading_guide ?? "",
        })}${lowerGradeRule(assignment.grade)}`,
      },
      { role: "user", content: workBlock },
    ],
    evalSchema,
    EVAL_JSON_SCHEMA,
  );

  const errors = filterErrors(evaluated.errors, commonMistakes);
  const finalCorrect = resolveFinalCorrect(
    evaluated.final_correct,
    verifications,
  );
  const { errorKind, errorLocation } = resolveEvalError({
    kind: evaluated.error_kind,
    location: evaluated.error_location,
    finalCorrect,
    score: evaluated.score,
    answer,
  });

  return {
    score: finalCorrect ? evaluated.score : Math.min(evaluated.score, 5),
    final_correct: finalCorrect,
    errors,
    error_kind: errorKind,
    error_location: errorLocation,
  };
}

export async function gradeSubmissionAI(
  student: CurrentStudent,
  assignmentId: string,
): Promise<void> {
  try {
    if (!process.env.OPENAI_API_KEY) return;
    const service = createServiceClient();

    const { data: submission } = await service
      .from("submissions")
      .select("id, answer")
      .eq("assignment_id", assignmentId)
      .eq("member_id", student.memberId)
      .eq("attempt_number", 1)
      .eq("status", "submitted")
      .maybeSingle();
    if (!submission || !submission.answer?.trim()) return;

    const { data: assignment } = await service
      .from("assignments")
      .select(
        "id, content, expected_answer, common_mistakes, reference_solution, grading_guide, classes(grade)",
      )
      .eq("id", assignmentId)
      .maybeSingle();
    if (!assignment) return;

    const { count: hintCount } = await service
      .from("tutor_feedback")
      .select("*", { count: "exact", head: true })
      .eq("submission_id", submission.id)
      .eq("kind", "hint");

    const klass = assignment.classes as unknown as { grade: number } | null;
    const evaluated = await evaluateAnswer(
      { ...assignment, grade: klass?.grade },
      submission.answer,
    );

    const { error } = await service.from("submission_evals").upsert(
      {
        submission_id: submission.id,
        ...evaluated,
        hint_count: Math.min(hintCount ?? 0, 32767),
        ai_used: true,
      },
      { onConflict: "submission_id" },
    );
    if (error) throw new Error(error.message);
  } catch (err) {
    console.error("gradeSubmissionAI thất bại:", err);
  }
}
