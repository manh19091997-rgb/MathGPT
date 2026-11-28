import "server-only";

import { z } from "zod";

/**
 * AI đọc ảnh bài tập / ảnh lời giải và tạo lời giải tự động
 * (Giai đoạn 8) — dùng mô hình OpenAI có khả năng thị giác.
 *
 * Nguyên tắc: AI chỉ TẠO BẢN NHÁP. Giáo viên xem, sửa và duyệt
 * trước khi nội dung đến với học sinh.
 */

// ===================== Cấu trúc kết quả =====================

/** Kết quả đọc ảnh đề bài. */
export const extractedProblemSchema = z.object({
  content: z.string(),
  expectedAnswer: z.string(),
  referenceSolution: z.string(),
  expectedSteps: z.string(),
  commonMistakes: z.string(),
  hints: z.object({
    1: z.string(),
    2: z.string(),
    3: z.string(),
    4: z.string(),
  }),
});
export type ExtractedProblem = z.infer<typeof extractedProblemSchema>;

/** Kết quả đọc ảnh lời giải có sẵn. */
export const extractedSolutionSchema = z.object({
  referenceSolution: z.string(),
  expectedSteps: z.string(),
  expectedAnswer: z.string(),
});
export type ExtractedSolution = z.infer<typeof extractedSolutionSchema>;

/** Lời giải tự động do AI tạo. */
export const generatedSolutionSchema = extractedProblemSchema.extend({
  gradingGuide: z.string(),
});
export type GeneratedSolution = z.infer<typeof generatedSolutionSchema>;

// ===================== Gọi OpenAI =====================

interface ChatContentPart {
  type: "text" | "image_url";
  text?: string;
  image_url?: { url: string };
}

async function chatJSON<T>(
  messages: Array<{ role: "system" | "user"; content: string | ChatContentPart[] }>,
  schema: z.ZodType<T>,
  jsonSchema: Record<string, unknown>,
): Promise<T> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("Chưa cấu hình OPENAI_API_KEY");
  const model = process.env.OPENAI_VISION_MODEL || process.env.OPENAI_MODEL || "gpt-4o-mini";

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      max_tokens: 2500,
      messages,
      response_format: {
        type: "json_schema",
        json_schema: { name: "result", strict: true, schema: jsonSchema },
      },
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Lỗi OpenAI ${response.status}: ${body.slice(0, 200)}`);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string") throw new Error("OpenAI không trả về nội dung");

  const parsed = schema.safeParse(JSON.parse(content));
  if (!parsed.success) throw new Error("Phản hồi AI không đúng cấu trúc");
  return parsed.data;
}

const SOLUTION_JSON_SCHEMA = {
  type: "object",
  properties: {
    content: { type: "string" },
    expectedAnswer: { type: "string" },
    referenceSolution: { type: "string" },
    expectedSteps: { type: "string" },
    commonMistakes: { type: "string" },
    gradingGuide: { type: "string" },
    hints: {
      type: "object",
      properties: {
        1: { type: "string" },
        2: { type: "string" },
        3: { type: "string" },
        4: { type: "string" },
      },
      required: ["1", "2", "3", "4"],
      additionalProperties: false,
    },
  },
  required: [
    "content",
    "expectedAnswer",
    "referenceSolution",
    "expectedSteps",
    "commonMistakes",
    "gradingGuide",
    "hints",
  ],
  additionalProperties: false,
};

const PROBLEM_JSON_SCHEMA = {
  type: "object",
  properties: {
    content: { type: "string" },
    expectedAnswer: { type: "string" },
    referenceSolution: { type: "string" },
    expectedSteps: { type: "string" },
    commonMistakes: { type: "string" },
    hints: {
      type: "object",
      properties: {
        1: { type: "string" },
        2: { type: "string" },
        3: { type: "string" },
        4: { type: "string" },
      },
      required: ["1", "2", "3", "4"],
      additionalProperties: false,
    },
  },
  required: ["content", "expectedAnswer", "referenceSolution", "expectedSteps", "commonMistakes", "hints"],
  additionalProperties: false,
};

const READ_SOLUTION_JSON_SCHEMA = {
  type: "object",
  properties: {
    referenceSolution: { type: "string" },
    expectedSteps: { type: "string" },
    expectedAnswer: { type: "string" },
  },
  required: ["referenceSolution", "expectedSteps", "expectedAnswer"],
  additionalProperties: false,
};

// ===================== Các hàm chính =====================

function imageDataUrl(buffer: Buffer, mimeType: string): string {
  return `data:${mimeType};base64,${buffer.toString("base64")}`;
}

/**
 * Đọc ảnh đề bài → chuyển thành đề bài + gợi ý + lời giải mẫu.
 * @param image ảnh dạng Buffer (png/jpg).
 */
export async function readProblemFromImage(
  image: Buffer,
  mimeType: string,
): Promise<ExtractedProblem> {
  return chatJSON(
    [
      {
        role: "system",
        content:
          "Bạn là trợ lý giáo viên Toán THCS Việt Nam. Nhiệm vụ: đọc ảnh đề bài toán (sách giáo khoa, vở, ảnh chụp) và chuyển thành đề bài dạng văn bản rõ ràng cùng dữ liệu hỗ trợ. " +
          "Ghi công thức dưới dạng LaTeX đặt trong cặp dấu $...$ (ví dụ $3x + 5 = 20$). " +
          "Nếu đề bài có nhiều câu, hãy tách rõ từng câu trong trường content. " +
          "Tạo gợi ý 4 cấp: cấp 1 nhắc kiến thức, cấp 2 định hướng, cấp 3 gợi ý thao tác, cấp 4 lời giải chi tiết. " +
          "Trả về JSON đúng cấu trúc.",
      },
      {
        role: "user",
        content: [
          { type: "text", text: "Hãy đọc ảnh đề bài bên dưới và trích xuất đầy đủ." },
          { type: "image_url", image_url: { url: imageDataUrl(image, mimeType) } },
        ],
      },
    ],
    extractedProblemSchema,
    PROBLEM_JSON_SCHEMA,
  );
}

/**
 * Đọc văn bản đề bài (trích từ file PDF đánh máy) → chuyển thành
 * đề bài + gợi ý + lời giải mẫu như khi đọc ảnh.
 */
export async function readProblemFromText(
  text: string,
): Promise<ExtractedProblem> {
  return chatJSON(
    [
      {
        role: "system",
        content:
          "Bạn là trợ lý giáo viên Toán THCS Việt Nam. Nhiệm vụ: đọc văn bản đề bài toán (trích từ file PDF) và chuẩn hóa thành đề bài rõ ràng cùng dữ liệu hỗ trợ. " +
          "Ghi công thức dưới dạng LaTeX đặt trong cặp dấu $...$ (ví dụ $3x + 5 = 20$). " +
          "Nếu đề bài có nhiều câu, hãy tách rõ từng câu trong trường content. " +
          "Tạo gợi ý 4 cấp: cấp 1 nhắc kiến thức, cấp 2 định hướng, cấp 3 gợi ý thao tác, cấp 4 lời giải chi tiết. " +
          "Trả về JSON đúng cấu trúc.",
      },
      {
        role: "user",
        content: `Văn bản đề bài trích xuất được:\n\n${text}`,
      },
    ],
    extractedProblemSchema,
    PROBLEM_JSON_SCHEMA,
  );
}

/**
 * Trích xuất văn bản thuần từ ảnh (OCR) — dùng cho tài liệu
 * tham khảo mà giáo viên tải lên (sách, giáo án, bảng...).
 */
export async function extractTextFromImage(
  image: Buffer,
  mimeType: string,
): Promise<string> {
  const result = await chatJSON(
    [
      {
        role: "system",
        content:
          "Bạn là trợ lý trích xuất văn bản. Hãy đọc ảnh và ghi lại TOÀN BỘ nội dung văn bản (kể cả công thức — ghi dưới dạng LaTeX trong cặp $...$). " +
          "Giữ nguyên bố cục, đánh số mục nếu có. Trả về JSON đúng cấu trúc.",
      },
      {
        role: "user",
        content: [
          { type: "text", text: "Hãy trích xuất toàn bộ văn bản trong ảnh này." },
          { type: "image_url", image_url: { url: imageDataUrl(image, mimeType) } },
        ],
      },
    ],
    z.object({ text: z.string() }),
    {
      type: "object",
      properties: { text: { type: "string" } },
      required: ["text"],
      additionalProperties: false,
    },
  );
  return result.text;
}

/**
 * Đọc ảnh lời giải có sẵn (viết tay/đánh máy) → chuẩn hóa thành
 * lời giải tham khảo để hướng dẫn học sinh.
 */
export async function readSolutionFromImage(
  image: Buffer,
  mimeType: string,
  problemContent: string,
): Promise<ExtractedSolution> {
  return chatJSON(
    [
      {
        role: "system",
        content:
          "Bạn là trợ lý giáo viên Toán THCS Việt Nam. Nhiệm vụ: đọc ảnh LỜI GIẢI có sẵn và chuyển thành lời giải dạng văn bản chuẩn, đúng các bước. " +
          "Ghi công thức dưới dạng LaTeX đặt trong cặp dấu $...$. " +
          "Giữ nguyên ý tưởng của lời giải trong ảnh; nếu có chỗ viết thiếu, hãy bổ sung cho đủ và mạch lạc. Trả về JSON đúng cấu trúc.",
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `Đề bài tương ứng: ${problemContent || "(chưa có)"}\n\nHãy đọc ảnh lời giải bên dưới.`,
          },
          { type: "image_url", image_url: { url: imageDataUrl(image, mimeType) } },
        ],
      },
    ],
    extractedSolutionSchema,
    READ_SOLUTION_JSON_SCHEMA,
  );
}

/**
 * Tạo lời giải tự động (bản nháp) cho một đề bài —
 * giáo viên xem/sửa trước khi dùng.
 */
export async function generateSolutionDraft(input: {
  content: string;
  grade?: number;
  topic?: string;
}): Promise<GeneratedSolution> {
  return chatJSON(
    [
      {
        role: "system",
        content:
          "Bạn là giáo viên Toán THCS Việt Nam giàu kinh nghiệm. Hãy soạn lời giải mẫu cho đề bài: trình bày từng bước rõ ràng, đúng chương trình lớp " +
          (input.grade ?? 9) +
          ". " +
          "Ghi công thức dưới dạng LaTeX đặt trong cặp dấu $...$ (ví dụ $\\frac{1}{2} + \\frac{1}{3} = \\frac{5}{6}$). " +
          "Tạo gợi ý 4 cấp cho học sinh (cấp 1: nhắc kiến thức; cấp 2: định hướng; cấp 3: gợi ý thao tác; cấp 4: lời giải chi tiết), " +
          "hướng dẫn chấm theo từng bước, và liệt kê các lỗi học sinh thường mắc. Trả về JSON đúng cấu trúc.",
      },
      {
        role: "user",
        content: `Đề bài: ${input.content}${input.topic ? `\nChủ đề: ${input.topic}` : ""}`,
      },
    ],
    generatedSolutionSchema,
    SOLUTION_JSON_SCHEMA,
  );
}
