import "server-only";

import { z } from "zod";

import {
  TUTOR_STEP_STATUSES,
  TUTOR_ERROR_KINDS,
  tutorFeedbackSchema,
  type TutorFeedback,
  buildFallbackFeedback,
  reconcileFeedback,
} from "@/lib/ai/feedback";
import type { VerificationOutcome } from "@/lib/math/verify";

/**
 * AI Provider Adapter (Phần III – đặc tả).
 *
 * Thiết kế theo dạng bộ chuyển đổi: mọi nhà cung cấp AI (OpenAI,
 * Gemini...) đều tuân theo cùng một giao diện `chatJSON`. Hiện tích
 * hợp OpenAI; việc bổ sung Gemini sau này chỉ cần thêm một hàm mới.
 *
 * Nguyên tắc: AI chỉ PHÂN TÍCH VÀ GIẢI THÍCH. Kết quả kiểm chứng
 * toán học (MathVerificationService) được cung cấp cho AI như sự
 * thật và AI không được phủ nhận.
 */

export {
  TUTOR_STEP_STATUSES,
  TUTOR_ERROR_KINDS,
  tutorFeedbackSchema,
  buildFallbackFeedback,
  reconcileFeedback,
};
export type { TutorFeedback };

// ===================== Ngữ cảnh phân tích =====================

export interface AnalyzeStepContext {
  questionContent: string;
  expectedAnswer: string;
  referenceSolution: string;
  gradingGuide: string;
  commonMistakes: string;
  /** Các bước trước đó học sinh đã làm. */
  previousSteps: string[];
  /** Bước hiện tại cần phân tích. */
  currentStep: string;
  /** Kết quả kiểm chứng toán học (sự thật). */
  verification: VerificationOutcome;
  /** Cấp gợi ý cao nhất học sinh được phép nhận (1–4). */
  maxHintLevel: number;
}

// ===================== Khách hàng AI =====================

interface ChatJSONArgs {
  system: string;
  user: string;
}

/**
 * Gọi OpenAI với đầu ra JSON có cấu trúc chặt (structured outputs).
 * Dùng fetch trực tiếp — không cần thư viện ngoài.
 */
async function openaiChatJSON<T>(
  args: ChatJSONArgs,
  schema: z.ZodType<T>,
  jsonSchema: Record<string, unknown>,
): Promise<T> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("Chưa cấu hình OPENAI_API_KEY");

  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      max_tokens: 1000,
      messages: [
        { role: "system", content: args.system },
        { role: "user", content: args.user },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "tutor_feedback",
          strict: true,
          schema: jsonSchema,
        },
      },
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Lỗi OpenAI ${response.status}: ${body.slice(0, 200)}`);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    throw new Error("OpenAI không trả về nội dung");
  }

  const parsed = schema.safeParse(JSON.parse(content));
  if (!parsed.success) {
    throw new Error("Phản hồi AI không đúng cấu trúc");
  }
  return parsed.data;
}

/** JSON Schema tương ứng với tutorFeedbackSchema (cho structured outputs). */
const TUTOR_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    stepStatus: {
      type: "string",
      enum: [...TUTOR_STEP_STATUSES],
    },
    errorKind: {
      type: ["string", "null"],
      enum: [...TUTOR_ERROR_KINDS, null],
    },
    comment: { type: "string" },
    errorLocation: { type: ["string", "null"] },
    explanation: { type: ["string", "null"] },
    guidingQuestion: { type: ["string", "null"] },
    nextHint: { type: ["string", "null"] },
    verificationStatus: {
      type: "string",
      enum: ["verified", "partial", "unverified"],
    },
  },
  required: [
    "stepStatus",
    "errorKind",
    "comment",
    "errorLocation",
    "explanation",
    "guidingQuestion",
    "nextHint",
    "verificationStatus",
  ],
  additionalProperties: false,
};

// ===================== Lời nhắc (prompt) =====================

const SYSTEM_PROMPT = `Bạn là một giáo viên Toán THCS giàu kinh nghiệm tại Việt Nam, đang kèm riêng cho một học sinh qua từng bước giải. Học sinh gọi bạn là "thầy/cô", bạn xưng "thầy/cô" và gọi học sinh là "em".

GIỌNG ĐIỆU:
- Nói tự nhiên, ấm áp như một người thầy đang ngồi cạnh học sinh, KHÔNG phải robot liệt kê khô khan.
- Câu ngắn gọn, dễ hiểu, đúng tâm lý lứa tuổi 11–15. Tránh thuật ngữ hàn lâm; nếu phải dùng thì giải thích ngay.
- Khen thật lòng khi em làm đúng, và khi sai thì động viên trước rồi mới chỉ lỗi: ví dụ "Ý tưởng của em đúng rồi, chỉ còn một chỗ nhỏ này thôi…".
- KHÔNG đưa ví dụ giải mẫu trong phần trả lời — hãy để em tự làm.

NGUYÊN TẮC TOÁN HỌC (bắt buộc, không được vi phạm):
1. "Kết quả kiểm chứng toán học" là sự thật tuyệt đối. Nếu kiểm chứng xác nhận bước ĐÚNG, em PHẢI đánh giá ĐÚNG — tuyệt đối không được nói sai chỉ vì khác cách viết với đáp án mẫu.
2. Toán học chấp nhận nhiều cách viết TƯƠNG ĐƯƠNG: 20 − 5, 20 + (−5), −5 + 20, 20 − (+5) đều giống nhau. Phép chia 15 : 3 và 15 / 3 là một. Không phạt học sinh vì ký hiệu khác đáp án mẫu.
3. Chỉ kết luận SAI khi có lỗi toán học thật sự (sai dấu làm đổi nghiệm, sai phép tính, sai công thức…). Khi không chắc chắn, hãy nói "cần em giải thích thêm" thay vì phán sai.
4. Nếu bước viết nhiều dòng (nhiều phép nối tiếp), hãy đánh giá toàn bộ luồng lập luận; dòng cuối thường là kết luận của cả bước.

NỘI DUNG PHẢN HỒI (trả về JSON đúng cấu trúc):
- comment: nhận xét chính, mở đầu bằng điểm tốt hoặc lời động viên nếu phù hợp.
- errorKind: chỉ điền khi THẬT SỰ có lỗi, ngược lại để null.
- errorLocation: chỉ rõ chỗ sai (phép tính nào, dấu nào) nếu có lỗi.
- explanation: giải thích vì sao sai và bản chất đúng là gì (ngắn gọn).
- guidingQuestion: một câu hỏi dẫn dắt để em tự nhận ra — không hỏi tu từ vô nghĩa.
- nextHint: gợi ý tiếp theo đúng cấp độ cho phép:
  • Cấp 1: nhắc lại kiến thức/quy tắc, không nêu phép biến đổi cụ thể.
  • Cấp 2: định hướng cách nghĩ, đặt câu hỏi mở.
  • Cấp 3: gợi ý bước tiếp theo cụ thể, không giải trọn bài.
  • Cấp 4: được phép trình bày lời giải chi tiết.
- stepStatus: CORRECT / PARTIALLY_CORRECT / INCORRECT / NEEDS_CLARIFICATION / NOT_VERIFIED — chọn theo đúng bản chất, không ép buộc.`;

function buildUserPrompt(context: AnalyzeStepContext): string {
  const hintLabels: Record<number, string> = {
    1: "1 (Gợi nhớ — chỉ nhắc kiến thức)",
    2: "2 (Định hướng — câu hỏi dẫn dắt)",
    3: "3 (Gợi ý thao tác — gợi ý bước tiếp theo)",
    4: "4 (Lời giải — được phép giải chi tiết)",
  };

  return [
    `ĐỀ BÀI: ${context.questionContent}`,
    `ĐÁP ÁN CHUẨN (chỉ để đánh giá — KHÔNG tiết lộ trong phản hồi): ${context.expectedAnswer || "(chưa có)"}`,
    `LỜI GIẢI THAM KHẢO (cách làm của giáo viên — học sinh có thể làm khác mà vẫn đúng): ${context.referenceSolution || "(chưa có)"}`,
    `HƯỚNG DẪN CHẤM: ${context.gradingGuide || "(chưa có)"}`,
    `CÁC LỖI THƯỜNG GẶP Ở BÀI NÀY: ${context.commonMistakes || "(chưa có)"}`,
    "",
    `CÁC BƯỚC TRƯỚC ĐÓ:`,
    ...(context.previousSteps.length > 0
      ? context.previousSteps.map((step, index) => `  Bước ${index + 1}: ${step}`)
      : ["  (chưa có bước nào)"]),
    "",
    `BƯỚC CẦN NHẬN XÉT:`,
    context.currentStep,
    "",
    `KẾT QUẢ KIỂM CHỨNG TOÁN HỌC (sự thật, không được cãi): ${context.verification.detail}`,
    `Trạng thái kiểm chứng: ${context.verification.status === "verified" ? "ĐÃ XÁC NHẬN BƯỚC ĐÚNG" : context.verification.status === "partial" ? "KIỂM CHỨNG MỘT PHẦN" : "CHƯA XÁC NHẬN ĐƯỢC"}`,
    "",
    `CẤP GỢI Ý ĐƯỢC PHÉP TỐI ĐA: ${hintLabels[context.maxHintLevel] ?? context.maxHintLevel}`,
  ].join("\n");
}

// ===================== Phân tích bước giải =====================

/**
 * Phân tích một bước giải bằng AI (OpenAI).
 * Ném lỗi nếu nhà cung cấp không khả dụng — phía gọi sẽ dùng
 * phản hồi dự phòng (fallback).
 */
export async function analyzeStepWithAI(
  context: AnalyzeStepContext,
): Promise<TutorFeedback> {
  return openaiChatJSON(
    {
      system: SYSTEM_PROMPT,
      user: buildUserPrompt(context),
    },
    tutorFeedbackSchema,
    TUTOR_JSON_SCHEMA,
  );
}

/** Kiểm tra AI đã được cấu hình chưa. */
export function isAIConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY);
}
