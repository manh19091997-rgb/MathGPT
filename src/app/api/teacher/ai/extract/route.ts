import { z } from "zod";

import { jsonError, jsonOk } from "@/lib/api";
import { getCurrentTeacher } from "@/lib/auth/teacher";
import {
  readProblemFromImage,
  readSolutionFromImage,
} from "@/lib/ai/vision";
import { getImage } from "@/lib/storage";

/**
 * AI đọc ảnh bài tập / ảnh lời giải của giáo viên.
 * POST /api/teacher/ai/extract
 * Body: { path, mode: "problem" | "solution", problemContent? }
 *
 * Kết quả là BẢN NHÁP — giáo viên xem, sửa rồi mới lưu.
 */
const extractSchema = z.object({
  path: z.string().min(1),
  mode: z.enum(["problem", "solution"]),
  problemContent: z.string().max(8000).optional(),
});

export async function POST(request: Request) {
  const teacher = await getCurrentTeacher();
  if (!teacher) return jsonError(401, "unauthorized", "Vui lòng đăng nhập.");

  const body = await request.json().catch(() => null);
  const parsed = extractSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_input",
      parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ",
    );
  }

  const image = await getImage(parsed.data.path);
  if (!image) {
    return jsonError(404, "not_found", "Không tìm thấy ảnh này.");
  }

  try {
    if (parsed.data.mode === "problem") {
      const result = await readProblemFromImage(image.buffer, image.contentType);
      return jsonOk({ problem: result });
    }
    const result = await readSolutionFromImage(
      image.buffer,
      image.contentType,
      parsed.data.problemContent ?? "",
    );
    return jsonOk({ solution: result });
  } catch (error) {
    return jsonError(
      500,
      "ai_failed",
      error instanceof Error
        ? `AI không đọc được ảnh: ${error.message}`
        : "AI không đọc được ảnh.",
    );
  }
}
