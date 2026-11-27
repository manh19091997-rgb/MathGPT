import "server-only";

import { z } from "zod";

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

// ===================== Cấu trúc phản hồi của gia sư =====================

export const TUTOR_STEP_STATUSES = [
  "CORRECT",
  "PARTIALLY_CORRECT",
  "INCORRECT",
  "NEEDS_CLARIFICATION",
  "NOT_VERIFIED",
] as const;

export const TUTOR_ERROR_KINDS = [
  "CONCEPT_ERROR",
  "FORMULA_ERROR",
  "METHOD_ERROR",
  "ALGEBRA_ERROR",
  "CALCULATION_ERROR",
  "CONDITION_ERROR",
  "PRESENTATION_ERROR",
  "INCOMPLETE",
] as const;

/** Phản hồi của gia sư AI cho một bước giải (Phần VII.4). */
export const tutorFeedbackSchema = z.object({
  stepStatus: z.enum(TUTOR_STEP_STATUSES),
  errorKind: z.enum(TUTOR_ERROR_KINDS).nullable(),
  comment: z.string(),
  errorLocation: z.string().nullable(),
  explanation: z.string().nullable(),
  guidingQuestion: z.string().nullable(),
  nextHint: z.string().nullable(),
  verificationStatus: z.enum(["verified", "partial", "unverified"]),
});

export type TutorFeedback = z.infer<typeof tutorFeedbackSchema>;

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

const SYSTEM_PROMPT = `Bạn là gia sư Toán THCS tại Việt Nam, đồng hành với học sinh qua từng bước giải.
Nhiệm vụ: phân tích MỘT bước giải của học sinh trong ngữ cảnh bài toán và các bước trước đó.

Quy tắc bắt buộc:
1. KHÔNG đưa đáp án cuối cùng của bài toán, trừ khi cấp gợi ý được phép là 4 (Lời giải).
2. "Kết quả kiểm chứng toán học" là sự thật tuyệt đối — không được phủ nhận hoặc mâu thuẫn với nó.
3. Nếu học sinh dùng phương pháp khác đáp án mẫu nhưng toán học ĐÚNG → đánh giá ĐÚNG, không phạt.
4. Phải chỉ ra VỊ TRÍ lỗi cụ thể (phép tính nào, dấu nào) nếu có lỗi.
5. Phân loại lỗi theo đúng một trong các loại đã cho; nếu không có lỗi thì để null.
6. Đặt câu hỏi dẫn dắt thay vì làm thay; gợi ý tiếp theo phải đúng cấp độ cho phép:
   - Cấp 1: chỉ nhắc kiến thức/quy tắc, KHÔNG nêu phép biến đổi cụ thể.
   - Cấp 2: định hướng cách tiếp cận, đặt câu hỏi dẫn dắt.
   - Cấp 3: gợi ý bước tiếp theo cụ thể, KHÔNG giải trọn bài.
   - Cấp 4: được phép trình bày lời giải chi tiết.
7. Ngôn ngữ tiếng Việt, giọng thân thiện, phù hợp học sinh THCS, ngắn gọn.
8. Trả về JSON đúng cấu trúc yêu cầu.`;

function buildUserPrompt(context: AnalyzeStepContext): string {
  const hintLabels: Record<number, string> = {
    1: "1 (Gợi nhớ — chỉ nhắc kiến thức)",
    2: "2 (Định hướng — câu hỏi dẫn dắt)",
    3: "3 (Gợi ý thao tác — gợi ý bước tiếp theo)",
    4: "4 (Lời giải — được phép giải chi tiết)",
  };

  return [
    `ĐỀ BÀI: ${context.questionContent}`,
    `ĐÁP ÁN CHUẨN (chỉ dùng để đánh giá, không tiết lộ vượt quá cấp gợi ý): ${context.expectedAnswer || "(chưa có)"}`,
    `LỜI GIẢI THAM KHẢO: ${context.referenceSolution || "(chưa có)"}`,
    `HƯỚNG DẪN CHẤM: ${context.gradingGuide || "(chưa có)"}`,
    `LỖI SAI THƯỜNG GẶP: ${context.commonMistakes || "(chưa có)"}`,
    "",
    `CÁC BƯỚC TRƯỚC ĐÓ:`,
    ...(context.previousSteps.length > 0
      ? context.previousSteps.map((step, index) => `  Bước ${index + 1}: ${step}`)
      : ["  (chưa có bước nào)"]),
    "",
    `BƯỚC CẦN PHÂN TÍCH: ${context.currentStep}`,
    "",
    `KẾT QUẢ KIỂM CHỨNG TOÁN HỌC (sự thật): ${context.verification.detail}`,
    `Trạng thái kiểm chứng: ${context.verification.status}`,
    `Phương pháp kiểm chứng: ${context.verification.method}`,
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

/**
 * Phản hồi dự phòng khi AI chưa được cấu hình hoặc gặp lỗi:
 * chỉ dùng kết quả kiểm chứng toán học, không bịa thêm.
 */
export function buildFallbackFeedback(
  verification: VerificationOutcome,
): TutorFeedback {
  const base: TutorFeedback = {
    stepStatus: "NOT_VERIFIED",
    errorKind: null,
    comment: verification.detail,
    errorLocation: null,
    explanation: null,
    guidingQuestion: null,
    nextHint: null,
    verificationStatus: verification.status,
  };

  if (verification.status === "verified") {
    return {
      ...base,
      stepStatus: "CORRECT",
      comment: `Bước này đúng. ${verification.detail}`,
    };
  }

  if (verification.status === "unverified") {
    const detail = verification.detail;
    const looksWrong =
      detail.includes("KHÔNG") || detail.includes("chưa đúng") || detail.includes("không bằng nhau");
    if (looksWrong) {
      return {
        ...base,
        stepStatus: "INCORRECT",
        errorKind:
          verification.method === "equation_transformation"
            ? "ALGEBRA_ERROR"
            : verification.method === "arithmetic"
              ? "CALCULATION_ERROR"
              : "METHOD_ERROR",
        errorLocation: "Bước hiện tại",
        explanation: detail,
        guidingQuestion:
          "Em thử kiểm tra lại xem phép biến đổi ở bước này có giữ nguyên giá trị hai vế không nhé?",
      };
    }
  }

  return base;
}

/** Kiểm tra AI đã được cấu hình chưa. */
export function isAIConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY);
}
