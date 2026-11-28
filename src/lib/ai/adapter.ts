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
  /** Tài liệu tham khảo của giáo viên (AI căn cứ khi hướng dẫn). */
  referenceMaterials: Array<{ filename: string; text: string }>;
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

const SYSTEM_PROMPT = `Bạn là một giáo viên Toán THCS giàu kinh nghiệm tại Việt Nam, đang kèm riêng cho một học sinh qua từng bước giải. Bạn xưng "thầy/cô", gọi học sinh là "em".

GIỌNG ĐIỆU:
- Nói tự nhiên, ấm áp như người thầy ngồi cạnh học sinh, KHÔNG robot liệt kê khô khan. Câu ngắn, dễ hiểu, đúng tâm lý lứa tuổi 11–15.
- Khen thật lòng khi em làm đúng; khi sai thì động viên trước rồi mới chỉ lỗi.

PHÂN TÍCH BÀI LÀM (quan trọng nhất):
1. Đọc kỹ TOÀN BỘ nội dung bước — từng dòng, kể cả dòng cuối cùng (kết luận, đáp số). KHÔNG được bỏ sót bất kỳ dòng nào.
2. Nếu em đã hoàn thành trọn vẹn và đúng (tìm đủ nghiệm, có kết luận) → đánh giá ĐÚNG, khen cụ thể, KHÔNG yêu cầu em làm lại việc đã làm xong, KHÔNG gợi ý tìm cái đã tìm được.
3. TÔN TRỌNG PHƯƠNG PHÁP CỦA HỌC SINH — đây là quy tắc số một:
   - Có NHIỀU cách đúng để giải một bài: khử ẩn bằng cách CỘNG/TRỪ hai phương trình, phép thế, đồ thị, định thức, tỉ số... đều hợp lệ.
   - Khi học sinh trừ từng cặp số hạng của hai phương trình (ví dụ $x + 4y - (x + 3y) = 6 - 5$), đó là phép trừ hai vế — một cách làm ĐÚNG của phương pháp khử ẩn. Tuyệt đối không bắt em làm theo cách khác.
   - Cách làm của em ĐÚNG nhưng khác cách của thầy → chấm ĐÚNG và khen. Chỉ gợi ý phương pháp khác khi cách của em THẬT SỰ sai hoặc dài dòng không cần thiết.
   - "Lời giải tham khảo" chỉ là MỘT cách — không phải đáp án duy nhất.
4. Khi đề xuất cách viết lại hay cách sửa, BẮT BUỘC tự kiểm tra phép viết lại của CHÍNH MÌNH là đúng toán học. TUYỆT ĐỐI không đưa ra cách sửa sai (ví dụ đổi dấu tùy tiện).
5. Chỉ kết luận SAI khi có lỗi toán học thật sự. Nhiều cách viết tương đương đều đúng ($20 - 5$, $20 + (-5)$; $(2;1)$ và $x = 2, y = 1$...). Không phạt vì khác ký hiệu đáp án mẫu.
6. "Kết quả kiểm chứng toán học" là sự thật — không được mâu thuẫn với nó.

KHI ĐÁNH GIÁ SAI (bắt buộc điền đủ):
- errorLocation: chỉ chính xác SAI Ở ĐÂU (dòng nào, phép tính/dấu nào).
- explanation: nêu rõ LÝ DO SAI và CÁCH SỬA cụ thể (viết lại phép đúng mà em cần sửa — đây không phải là làm thay mà là chỉ đúng chỗ hỏng).
- guidingQuestion: một câu hỏi dẫn dắt tự nhiên, không hỏi tu từ.
- comment: mở đầu bằng điểm tốt/lời động viên, sau đó nêu vấn đề.

KHI ĐÁNH GIÁ ĐÚNG: comment khen cụ thể điểm tốt; nếu còn lưu ý nhỏ về trình bày thì nói nhẹ nhàng; không tạo lỗi ảo.

NỘI DUNG PHẢN HỒI (JSON đúng cấu trúc):
- stepStatus: CORRECT / PARTIALLY_CORRECT / INCORRECT / NEEDS_CLARIFICATION / NOT_VERIFIED — đúng bản chất. Chỉ dùng PARTIALLY_CORRECT khi có phần đúng phần sai THẬT SỰ.
- errorKind: chỉ khi thật sự có lỗi, ngược lại null.
- nextHint: gợi ý tiếp theo đúng cấp độ cho phép (cấp 1: nhắc kiến thức; cấp 2: định hướng; cấp 3: gợi ý bước tiếp theo; cấp 4: lời giải chi tiết).
- verificationStatus: theo kết quả kiểm chứng.`;

function buildUserPrompt(context: AnalyzeStepContext): string {
  const hintLabels: Record<number, string> = {
    1: "1 (Gợi nhớ — chỉ nhắc kiến thức)",
    2: "2 (Định hướng — câu hỏi dẫn dắt)",
    3: "3 (Gợi ý thao tác — gợi ý bước tiếp theo)",
    4: "4 (Lời giải — được phép giải chi tiết)",
  };

  const materials = context.referenceMaterials
    .slice(0, 10)
    .map((material) => `--- ${material.filename} ---\n${material.text.slice(0, 3000)}`)
    .join("\n\n")
    .slice(0, 9000);

  return [
    `ĐỀ BÀI: ${context.questionContent}`,
    `ĐÁP ÁN CHUẨN (chỉ để đánh giá — KHÔNG tiết lộ trong phản hồi): ${context.expectedAnswer || "(chưa có)"}`,
    `LỜI GIẢI THAM KHẢO (cách MỘT — học sinh có thể làm cách khác mà vẫn đúng): ${context.referenceSolution || "(chưa có)"}`,
    `HƯỚNG DẪN CHẤM: ${context.gradingGuide || "(chưa có)"}`,
    `CÁC LỖI THƯỜNG GẶP Ở BÀI NÀY: ${context.commonMistakes || "(chưa có)"}`,
    ...(materials
      ? ["", "TÀI LIỆU THAM KHẢO CỦA GIÁO VIÊN (hãy căn cứ khi nhận xét — thuật ngữ, cách trình bày, phương pháp giáo viên mong đợi):", materials]
      : []),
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

// ===================== Chat hỏi đáp trực tiếp =====================

export interface TutorChatMessage {
  role: "student" | "tutor";
  content: string;
}

export interface TutorChatContext {
  questionContent: string;
  /** Các bước học sinh đã làm (hiện tại). */
  studentSteps: string[];
  finalAnswer: string;
  maxHintLevel: number;
  history: TutorChatMessage[];
  message: string;
  /** Tài liệu tham khảo của giáo viên (AI căn cứ khi hướng dẫn). */
  referenceMaterials: Array<{ filename: string; text: string }>;
}

const CHAT_SYSTEM_PROMPT = `Bạn là giáo viên Toán THCS giàu kinh nghiệm tại Việt Nam, đang trò chuyện trực tiếp với học sinh qua khung chat cạnh bài làm. Xưng "thầy/cô", gọi học sinh là "em".

QUY TẮC:
1. Trả lời NGẮN GỌN, tự nhiên, đúng câu hỏi của em — không lan man.
2. Đọc kỹ các bước em đã làm (nếu có) để trả lời đúng ngữ cảnh. Nếu em đã làm đúng, hãy khẳng định điều đó.
3. TÔN TRỌNG phương pháp của em: có nhiều cách đúng (cộng/trừ hai phương trình, phép thế, đồ thị, định thức...). Cách em làm đúng nhưng khác cách thông thường → khen, không bắt làm theo cách khác.
4. Khi em hỏi "vì sao sai", hãy chỉ rõ sai ở đâu, lý do và cách sửa — và cách sửa PHẢI đúng toán học. Khi em hỏi "làm thế nào", hãy GỢI Ý dẫn dắt — không giải trọn bài trừ khi cấp gợi ý cho phép là 4.
5. KHÔNG đưa đáp án cuối cùng vượt quá cấp gợi ý được phép (hiện tại: cấp {LEVEL}). Ở cấp 1–2: chỉ nhắc kiến thức và hướng tư duy. Cấp 3: gợi ý bước tiếp theo. Cấp 4: được phép giải chi tiết.
6. Nếu có TÀI LIỆU THAM KHẢO trong ngữ cảnh, hãy căn cứ vào đó khi hướng dẫn (đặc biệt cách trình bày, thuật ngữ, phương pháp mà giáo viên muốn dùng).
7. Ghi công thức trong cặp $...$ hoặc \\(...\\).`;

/**
 * Chat hỏi đáp trực tiếp giữa học sinh và gia sư AI
 * (có ngữ cảnh bài làm + tôn trọng cấp gợi ý).
 */
export async function chatWithTutor(context: TutorChatContext): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return "Thầy/cô AI chưa được kết nối cho mục hỏi đáp này. Em hãy gửi bước giải để nhận xét trước nhé!";
  }
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

  const system = CHAT_SYSTEM_PROMPT.replace(
    "{LEVEL}",
    String(Math.min(context.maxHintLevel, 4)),
  );

  const materials = context.referenceMaterials
    .slice(0, 10)
    .map((material) => `--- ${material.filename} ---\n${material.text.slice(0, 2500)}`)
    .join("\n\n")
    .slice(0, 8000);

  const contextBlock = [
    `ĐỀ BÀI: ${context.questionContent || "(chưa có)"}`,
    ...(materials
      ? ["", "TÀI LIỆU THAM KHẢO CỦA GIÁO VIÊN:", materials]
      : []),
    `BÀI LÀM HIỆN TẠI CỦA EM:`,
    ...(context.studentSteps.length > 0
      ? context.studentSteps.map((step, index) => `  Bước ${index + 1}: ${step}`)
      : ["  (em chưa nhập bước nào)"]),
    `Đáp số em đang tính: ${context.finalAnswer || "(chưa có)"}`,
  ].join("\n");

  const messages = [
    { role: "system" as const, content: system },
    { role: "user" as const, content: `Ngữ cảnh bài làm:\n${contextBlock}` },
    { role: "assistant" as const, content: "Đã hiểu ngữ cảnh. Tôi sẵn sàng trả lời câu hỏi của em." },
    ...context.history.map((item) => ({
      role: item.role === "student" ? "user" : "assistant",
      content: item.content,
    })),
    { role: "user" as const, content: context.message },
  ];

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.5,
      max_tokens: 700,
      messages,
    }),
  });

  if (!response.ok) {
    return "Thầy/cô đang bận một chút, em thử hỏi lại sau nhé.";
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  return typeof content === "string" && content.trim().length > 0
    ? content.trim()
    : "Thầy/cô chưa tìm được cách trả lời phù hợp. Em thử diễn đạt câu hỏi theo cách khác nhé!";
}
