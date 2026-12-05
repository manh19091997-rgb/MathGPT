import { readFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";

import type { CurrentStudent } from "@/lib/auth/studentSession";

const env = Object.fromEntries(
  readFileSync(".env", "utf8")
    .split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    }),
);
for (const [k, v] of Object.entries(env)) {
  if (!(k in process.env)) process.env[k] = v;
}

const itReal =
  process.env.RUN_AI_REAL === "1" && process.env.OPENAI_API_KEY
    ? it
    : it.skip;

let teacherId: string | undefined;

afterAll(async () => {
  if (!teacherId) return;
  const { createServiceClient } = await import("@/lib/supabase/server");
  await createServiceClient().auth.admin.deleteUser(teacherId);
});

describe("gradeSubmissionAI — request thật (RUN_AI_REAL=1)", () => {
  itReal(
    "chấm thẳng thang 10 → ghi score → báo cáo đọc được",
    async () => {
      const { createServiceClient } = await import("@/lib/supabase/server");
      const service = createServiceClient();

      const { data: created, error: createErr } =
        await service.auth.admin.createUser({
          email: `ai-real-${Date.now()}@example.com`,
          password: "MatKhauAiReal123!",
          email_confirm: true,
        });
      expect(createErr).toBeNull();
      teacherId = created.user!.id;

      const { data: teacher } = await service
        .from("teacher_profiles")
        .insert({ id: teacherId, display_name: "AI Real" })
        .select("id")
        .single();
      expect(teacher).toBeTruthy();

      const { data: cls } = await service
        .from("classes")
        .insert({
          teacher_id: teacherId,
          name: "Lớp AI real",
          grade: 7,
          join_code: `AI${Date.now().toString(36).toUpperCase()}`,
        })
        .select("id")
        .single();
      expect(cls).toBeTruthy();

      const { data: member } = await service
        .from("class_members")
        .insert({ class_id: cls!.id, display_name: "HS AI real" })
        .select("id")
        .single();
      expect(member).toBeTruthy();

      const { data: assignment } = await service
        .from("assignments")
        .insert({
          class_id: cls!.id,
          teacher_id: teacherId,
          name: "Bài AI real",
          status: "published",
          content: "Giải phương trình: 3x + 5 = 20",
          expected_answer: "x = 5",
          reference_solution:
            "1. Chuyển vế: 3x = 20 - 5 = 15\n2. Chia hai vế cho 3: x = 15 / 3 = 5\n3. Kiểm tra: 3·5 + 5 = 20 đúng",
          grading_guide: "Đúng 2 bước biến đổi và đáp án cuối = 5 thì đạt.",
        })
        .select("id")
        .single();
      expect(assignment).toBeTruthy();

      const { data: submission } = await service
        .from("submissions")
        .insert({
          assignment_id: assignment!.id,
          member_id: member!.id,
          status: "submitted",
          attempt_number: 1,
          submitted_at: new Date().toISOString(),
          answer: "3x = 20 - 5\nx = 5",
        })
        .select("id")
        .single();
      expect(submission).toBeTruthy();

      const { gradeSubmissionAI } = await import("@/lib/ai/evalGrader");
      await gradeSubmissionAI(
        { memberId: member!.id } as CurrentStudent,
        assignment!.id,
      );

      const { data: evalRow } = await service
        .from("submission_evals")
        .select("score, final_correct, errors, error_kind")
        .eq("submission_id", submission!.id)
        .maybeSingle();
      expect(evalRow, "AI không ghi bản ghi submission_evals").toBeTruthy();
      const score = Number(evalRow!.score);
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(10);
      expect(evalRow!.final_correct).toBe(true);

      const { data: wrongMember } = await service
        .from("class_members")
        .insert({ class_id: cls!.id, display_name: "HS sai" })
        .select("id")
        .single();
      const { data: wrongSubmission } = await service
        .from("submissions")
        .insert({
          assignment_id: assignment!.id,
          member_id: wrongMember!.id,
          status: "submitted",
          attempt_number: 1,
          submitted_at: new Date().toISOString(),
          answer: "3x = 20 + 5 = 25\nx = 25/3",
        })
        .select("id")
        .single();
      await gradeSubmissionAI(
        { memberId: wrongMember!.id } as CurrentStudent,
        assignment!.id,
      );
      const { data: wrongEval } = await service
        .from("submission_evals")
        .select("error_kind, error_location")
        .eq("submission_id", wrongSubmission!.id)
        .single();
      expect(wrongEval!.error_kind).toBeTruthy();

      const { getAssignmentReport } = await import("@/lib/db/reports");
      const report = await getAssignmentReport(teacherId, assignment!.id);
      expect(report?.students.find((s) => s.memberId === member!.id)?.aiEval)
        .toMatchObject({ score, finalCorrect: true });
      expect(report?.errorStats.map((s) => s.kind)).toContain(
        wrongEval!.error_kind,
      );
    },
    180_000,
  );
});
