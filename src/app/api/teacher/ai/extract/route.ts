import { z } from "zod";

import { jsonError, jsonOk } from "@/lib/api";
import { classifyTopic } from "@/lib/ai/topicClassifier";
import { getCurrentTeacher } from "@/lib/auth/teacher";
import {
  extractTextFromImage,
  readProblemFromImage,
  readProblemFromText,
  readSolutionFromImage,
} from "@/lib/ai/vision";
import { extractPdfText } from "@/lib/pdf";
import { listTopicsForTeacher } from "@/lib/db/topics";
import { getImage } from "@/lib/storage";
import { gradeSchema } from "@/lib/validation/schemas";

const extractSchema = z.object({
  path: z.string().min(1),
  mode: z.enum(["problem", "solution", "material"]),
  problemContent: z.string().max(8000).optional(),
  grade: gradeSchema.optional(),
});

async function withTopic<T extends { content: string }>(
  problem: T,
  teacherId: string,
  grade: number | undefined,
): Promise<T & { topic: string }> {
  if (!grade) return { ...problem, topic: "" };
  try {
    const topics = await listTopicsForTeacher(teacherId, grade);
    return {
      ...problem,
      topic: await classifyTopic(
        problem.content,
        grade,
        topics.map((topic) => topic.name),
      ),
    };
  } catch (error) {
    console.error("Không phân loại được dạng bài:", error);
    return { ...problem, topic: "" };
  }
}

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
      if (image.contentType === "application/pdf") {
        const text = await extractPdfText(image.buffer);
        if (!text) {
          return jsonError(
            422,
            "no_text",
            "Không đọc được văn bản trong PDF (có thể là bản ảnh chụp) — hãy dùng ảnh PNG/JPG để AI đọc bằng thị giác.",
          );
        }
        return jsonOk({
          problem: await withTopic(
            await readProblemFromText(text),
            teacher.id,
            parsed.data.grade,
          ),
        });
      }
      return jsonOk({
        problem: await withTopic(
          await readProblemFromImage(image.buffer, image.contentType),
          teacher.id,
          parsed.data.grade,
        ),
      });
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
