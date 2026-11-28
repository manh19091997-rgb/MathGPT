import { z } from "zod";

import { jsonError, jsonOk } from "@/lib/api";
import { getCurrentTeacher } from "@/lib/auth/teacher";
import {
  extractTextFromImage,
  readProblemFromImage,
  readProblemFromText,
  readSolutionFromImage,
} from "@/lib/ai/vision";
import { extractPdfText } from "@/lib/pdf";
import { getImage } from "@/lib/storage";

/**
 * AI đọc ảnh/PDF bài tập hoặc ảnh lời giải của giáo viên.
 * POST /api/teacher/ai/extract
 * Body: { path, mode: "problem" | "solution" | "material", problemContent? }
 *
 * mode "material": trích xuất văn bản tài liệu tham khảo (AI tự học).
 * Kết quả là BẢN NHÁP — giáo viên xem, sửa rồi mới lưu.
 */
const extractSchema = z.object({
  path: z.string().min(1),
  mode: z.enum(["problem", "solution", "material"]),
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
    return jsonError(404, "not_found", "Không tìm thấy tệp này.");
  }

  try {
    if (parsed.data.mode === "material") {
      // Tài liệu: PDF → trích văn bản; ảnh → OCR bằng AI thị giác.
      if (image.contentType === "application/pdf") {
        const text = await extractPdfText(image.buffer);
        if (!text) {
          return jsonError(
            422,
            "no_text",
            "Không đọc được văn bản trong PDF (có thể là bản ảnh chụp) — hãy dùng ảnh PNG/JPG để AI đọc bằng thị giác.",
          );
        }
        return jsonOk({ text });
      }
      const text = await extractTextFromImage(image.buffer, image.contentType);
      return jsonOk({ text });
    }

    if (parsed.data.mode === "problem") {
      // PDF đánh máy → trích văn bản rồi chuẩn hóa; ảnh → AI thị giác.
      if (image.contentType === "application/pdf") {
        const text = await extractPdfText(image.buffer);
        if (!text) {
          return jsonError(
            422,
            "no_text",
            "Không đọc được văn bản trong PDF (có thể là bản ảnh chụp) — hãy dùng ảnh PNG/JPG để AI đọc bằng thị giác.",
          );
        }
        const result = await readProblemFromText(text);
        return jsonOk({ problem: result });
      }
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
        ? `AI không đọc được tệp: ${error.message}`
        : "AI không đọc được tệp.",
    );
  }
}
