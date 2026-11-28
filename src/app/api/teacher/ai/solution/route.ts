import { z } from "zod";

import { jsonError, jsonOk } from "@/lib/api";
import { getCurrentTeacher } from "@/lib/auth/teacher";
import { generateSolutionDraft } from "@/lib/ai/vision";

/**
 * AI tạo lời giải tự động (bản nháp) cho một đề bài.
 * POST /api/teacher/ai/solution
 * Body: { content, grade?, topic? }
 *
 * Giáo viên xem, sửa và duyệt trước khi dùng với học sinh.
 */
const solutionSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Cần có đề bài để tạo lời giải")
    .max(8000),
  grade: z.number().int().min(6).max(9).optional(),
  topic: z.string().trim().max(100).optional(),
});

export async function POST(request: Request) {
  const teacher = await getCurrentTeacher();
  if (!teacher) return jsonError(401, "unauthorized", "Vui lòng đăng nhập.");

  const body = await request.json().catch(() => null);
  const parsed = solutionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_input",
      parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ",
    );
  }

  try {
    const result = await generateSolutionDraft(parsed.data);
    return jsonOk({ solution: result });
  } catch (error) {
    return jsonError(
      500,
      "ai_failed",
      error instanceof Error
        ? `AI không tạo được lời giải: ${error.message}`
        : "AI không tạo được lời giải.",
    );
  }
}
