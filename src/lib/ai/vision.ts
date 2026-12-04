import "server-only";

import { z } from "zod";

import { checkExtracted, checkMathText } from "@/lib/ai/extractCheck";
import {
  normalizeExtractedProblem,
  isJunkAnswer,
} from "@/lib/ai/extractNormalize";
import { FORMAT_RULE, FORMAT_JSON } from "@/lib/ai/formatRule";
import { SOLUTION_SAMPLE } from "@/lib/ai/examples/solutionSample";
import { partialJsonString, repairFormFeeds } from "@/lib/ai/jsonRepair";
import { hasUniqueSolution, verifyFinalAnswer } from "@/lib/math/verify";

export const extractedProblemSchema = z.object({
  content: z.string(),
  expectedAnswer: z.string(),
  referenceSolution: z.string(),
  commonMistakes: z.string(),
  hasSolution: z.boolean(),
  hints: z.object({
    1: z.string(),
    2: z.string(),
    3: z.string(),
    4: z.string(),
  }),
});
export type ExtractedProblem = z.infer<typeof extractedProblemSchema>;

export const extractedSolutionSchema = z.object({
  referenceSolution: z.string(),
  expectedAnswer: z.string(),
});
export type ExtractedSolution = z.infer<typeof extractedSolutionSchema>;

export const generatedSolutionSchema = extractedProblemSchema
  .omit({ hasSolution: true })
  .extend({ gradingGuide: z.string() });
export type GeneratedSolution = z.infer<typeof generatedSolutionSchema>;

interface ChatContentPart {
  type: "text" | "image_url";
  text?: string;
  image_url?: { url: string };
}

async function readStreamedContent(
  response: Response,
  onText: (soFar: string) => void,
): Promise<string | null> {
  if (!response.body) return null;
  const decoder = new TextDecoder();
  let buffer = "";
  let content = "";
  let finish: string | null = null;
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n");
    buffer = events.pop() ?? "";
    for (const event of events) {
      const payload = event.replace(/^data:\s*/, "").trim();
      if (!event.startsWith("data:") || payload === "[DONE]") continue;
      const choice = JSON.parse(payload)?.choices?.[0];
      finish = choice?.finish_reason ?? finish;
      const delta = choice?.delta?.content;
      if (typeof delta === "string" && delta.length > 0) {
        content += delta;
        onText(content);
      }
    }
  }
  return finish === "length" ? null : content;
}

export async function chatJSON<T>(
  messages: Array<{
    role: "system" | "user";
    content: string | ChatContentPart[];
  }>,
  schema: z.ZodType<T>,
  jsonSchema: Record<string, unknown>,
  opts?: { maxTokens?: number; onText?: (soFar: string) => void },
): Promise<T> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("Chưa cấu hình OPENAI_API_KEY");
  const model =
    process.env.OPENAI_VISION_MODEL ||
    process.env.OPENAI_MODEL ||
    "gpt-4o-mini";

  const TIMEOUT_MS = 45_000;
  const RETRY_HINT =
    "Lần trước bạn trả lời không hợp lệ (bị cắt giữa chừng, rỗng hoặc quá chậm). Trả lại JSON NGẮN GỌN nhất nhưng đủ các trường bắt buộc, không diễn giải thừa, đảm bảo đóng đủ ngoặc.";

  const callOnce = async (retryHint?: string): Promise<T> => {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: opts?.maxTokens ?? 6000,
        stream: Boolean(opts?.onText),
        messages: retryHint
          ? [...messages, { role: "user", content: retryHint }]
          : messages,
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

    const content = opts?.onText
      ? await readStreamedContent(response, opts.onText)
      : (await response.json())?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || content.length === 0) {
      throw new Error("__CUT__");
    }

    let json: unknown;
    try {
      json = repairFormFeeds(JSON.parse(content));
    } catch {
      throw new Error("__CUT__");
    }
    const parsed = schema.safeParse(json);
    if (!parsed.success) throw new Error("Phản hồi AI không đúng cấu trúc");
    return parsed.data;
  };

  const isRetryable = (e: unknown): boolean =>
    e instanceof Error &&
    (e.message === "__CUT__" || e.name === "TimeoutError");

  try {
    return await callOnce();
  } catch (error) {
    if (isRetryable(error)) {
      try {
        return await callOnce(RETRY_HINT);
      } catch (retryError) {
        if (retryError instanceof Error && retryError.message === "__CUT__") {
          throw new Error("AI trả về JSON bị cắt giữa chừng — thử lại sau.");
        }
        if (retryError instanceof Error && retryError.name === "TimeoutError") {
          throw new Error("AI trả lời quá chậm (hơn 45 giây) — thử lại.");
        }
        throw retryError;
      }
    }
    throw error;
  }
}

const PROBLEM_JSON_SCHEMA = {
  type: "object",
  properties: {
    content: { type: "string" },
    expectedAnswer: { type: "string" },
    referenceSolution: { type: "string" },
    commonMistakes: { type: "string" },
    hasSolution: {
      type: "boolean",
      description:
        "Ảnh có in sẵn lời giải hoặc đáp án không — true CHỈ khi thấy in sẵn",
    },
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
    "commonMistakes",
    "hasSolution",
    "hints",
  ],
  additionalProperties: false,
};

const READ_SOLUTION_JSON_SCHEMA = {
  type: "object",
  properties: {
    referenceSolution: { type: "string" },
    expectedAnswer: { type: "string" },
  },
  required: ["referenceSolution", "expectedAnswer"],
  additionalProperties: false,
};

function imageDataUrl(buffer: Buffer, mimeType: string): string {
  return `data:${mimeType};base64,${buffer.toString("base64")}`;
}

export async function readProblemFromImage(
  image: Buffer,
  mimeType: string,
): Promise<ExtractedProblem> {
  const system =
    "Bạn là trợ lý giáo viên Toán THCS Việt Nam. NGUYÊN TẮC BẤT BIẾN: nếu ảnh KHÔNG in sẵn lời giải/đáp án thì referenceSolution, expectedAnswer phải để RỖNG (chuỗi rỗng) — TUYỆT ĐỐI tự giải, tự suy ra, hay viết câu mô tả. " +
    'Đáp án phải là kết quả cụ thể (ví dụ "x = 5; y = -1", "vô nghiệm"); câu kiểu "Giá trị của x và y trong hệ phương trình trên" là SAI, cấm xuất hiện. hasSolution = true CHỈ khi ảnh thực sự thấy in sẵn lời giải hoặc đáp án. ' +
    "Nhiệm vụ: đọc ảnh đề bài toán (sách giáo khoa, vở, ảnh chụp) thành văn bản rõ ràng. hasSolution=false thì vẫn TẠO gợi ý 4 cấp và commonMistakes (đây là dữ liệu hỗ trợ AI, không phải trích từ ảnh). " +
    "Nếu đề bài có nhiều câu, tách rõ từng câu trong content. Trả về JSON đúng cấu trúc." +
    FORMAT_RULE;
  const user =
    "Hãy đọc ảnh đề bài bên dưới. Nhớ: chỉ điền lời giải/đáp án nếu ảnh CÓ in sẵn, không có thì để rỗng.";

  return readWithChecks(
    (feedback) =>
      chatJSON(
        [
          {
            role: "system",
            content: feedback ? `${system}\n\n${feedback}` : system,
          },
          {
            role: "user",
            content: [
              { type: "text", text: user },
              {
                type: "image_url",
                image_url: { url: imageDataUrl(image, mimeType) },
              },
            ],
          },
        ],
        extractedProblemSchema,
        PROBLEM_JSON_SCHEMA,
      ),
    normalizeExtractedProblem,
    checkExtracted,
  );
}

export async function readProblemFromText(
  text: string,
): Promise<ExtractedProblem> {
  const system =
    "Bạn là trợ lý giáo viên Toán THCS Việt Nam. NGUYÊN TẮC BẤT BIẾN: nếu văn bản nguồn KHÔNG có sẵn lời giải/đáp án thì referenceSolution, expectedAnswer phải để RỖNG (chuỗi rỗng) — TUYỆT ĐỐI tự giải hay viết câu mô tả. " +
    'Đáp án phải là kết quả cụ thể (ví dụ "x = 5; y = -1", "vô nghiệm"); câu kiểu "Giá trị của x và y trong hệ phương trình trên" là SAI, cấm. hasSolution = true CHỈ khi nguồn thực sự có in sẵn lời giải/đáp án. ' +
    "Nhiệm vụ: đọc văn bản đề bài toán (trích từ PDF) thành văn bản rõ ràng. hasSolution=false vẫn TẠO gợi ý 4 cấp và commonMistakes (dữ liệu hỗ trợ AI). " +
    "Nếu đề bài có nhiều câu, tách rõ từng câu trong content. Trả về JSON đúng cấu trúc." +
    FORMAT_RULE;

  return readWithChecks(
    (feedback) =>
      chatJSON(
        [
          {
            role: "system",
            content: feedback ? `${system}\n\n${feedback}` : system,
          },
          {
            role: "user",
            content: `Văn bản đề bài trích xuất được:\n\n${text}`,
          },
        ],
        extractedProblemSchema,
        PROBLEM_JSON_SCHEMA,
      ),
    normalizeExtractedProblem,
    checkExtracted,
  );
}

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
          {
            type: "text",
            text: "Hãy trích xuất toàn bộ văn bản trong ảnh này.",
          },
          {
            type: "image_url",
            image_url: { url: imageDataUrl(image, mimeType) },
          },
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

export async function readSolutionFromImage(
  image: Buffer,
  mimeType: string,
  problemContent: string,
): Promise<ExtractedSolution> {
  const system =
    "Bạn là trợ lý giáo viên Toán THCS Việt Nam. Nhiệm vụ: đọc ảnh LỜI GIẢI có sẵn và chuyển thành lời giải văn bản chuẩn, mỗi dòng một phép biến đổi. " +
    'Đáp án phải là kết quả cụ thể ("x = 5; y = -1", "vô nghiệm"); câu mô tả kiểu "giá trị của x và y" là SAI, cấm. ' +
    "Giữ nguyên ý tưởng lời giải trong ảnh; chỗ thiếu hãy bổ sung cho đủ. Trả về JSON đúng cấu trúc." +
    FORMAT_RULE;

  return readWithChecks(
    (feedback) =>
      chatJSON(
        [
          {
            role: "system",
            content: feedback ? `${system}\n\n${feedback}` : system,
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Đề bài tương ứng: ${problemContent || "(chưa có)"}\n\nHãy đọc ảnh lời giải bên dưới.`,
              },
              {
                type: "image_url",
                image_url: { url: imageDataUrl(image, mimeType) },
              },
            ],
          },
        ],
        extractedSolutionSchema,
        READ_SOLUTION_JSON_SCHEMA,
      ),
    normalizeExtractedProblem,
    (r) => [
      ...(r.referenceSolution.trim()
        ? []
        : ["Lời giải đang rỗng — ảnh có thể không đọc được, thử ảnh rõ hơn."]),
      ...checkMathText(r.referenceSolution),
    ],
  );
}

const gradeRule = (grade?: number): string =>
  grade
    ? `\nKiến thức: chỉ dùng đến hết lớp ${grade} (GDPT 2018) — KHÔNG đạo hàm, tích phân, logarit, vectơ, ma trận.${grade < 9 ? " Lớp dưới 9: không phương trình bậc hai, Vi-ét, căn bậc ba." : ""}${grade < 10 ? " Lớp dưới 10: không logarit, vectơ, bất phương trình bậc hai." : ""}`
    : "";

async function readWithChecks<T>(
  ask: (feedback: string | null) => Promise<T>,
  normalize: (raw: T) => T,
  check: (result: T) => string[],
): Promise<T> {
  const raw = await ask(null);
  const result = normalize(raw);
  const problems = check(result);
  if (problems.length > 0) {
    throw new Error(
      `AI đọc chưa đạt: ${problems.join("; ")}. Bấm "AI đọc ảnh" để làm lại.`,
    );
  }
  return result;
}

const coreSchema = z.object({
  expectedAnswer: z.string(),
  referenceSolution: z.string(),
});

const extrasSchema = z.object({
  commonMistakes: z.string(),
  gradingGuide: z.string(),
  hints: z.object({
    1: z.string(),
    2: z.string(),
    3: z.string(),
    4: z.string(),
  }),
});

const EXTRAS_JSON_SCHEMA = {
  type: "object",
  properties: {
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
  required: ["commonMistakes", "gradingGuide", "hints"],
  additionalProperties: false,
};

const mergedSolutionSchema = coreSchema.merge(extrasSchema);
const MERGED_JSON_SCHEMA = {
  type: "object",
  properties: {
    expectedAnswer: { type: "string" },
    referenceSolution: { type: "string" },
    ...EXTRAS_JSON_SCHEMA.properties,
  },
  required: [
    "expectedAnswer",
    "referenceSolution",
    ...EXTRAS_JSON_SCHEMA.required,
  ],
  additionalProperties: false,
};

const coreSystem = (grade: number): string =>
  "Bạn là giáo viên Toán THCS Việt Nam giàu kinh nghiệm. Giải bài Toán dưới đây rồi trả lời giải + đáp án. " +
  "Lời giải viết có cấu trúc, chia thành các mục đánh số (ví dụ: 1. Đổi đơn vị và đặt ẩn, 2. Lập hệ phương trình, 3. Giải hệ phương trình, 4. Kết luận — chọn mục phù hợp với đề); " +
  'trong mỗi mục nêu rõ việc đặt ẩn, điều kiện (nếu có), rồi trình bày từng bước biến đổi; các dòng dẫn dắt bằng lời ("Đặt u = …", "Cộng hai phương trình:") được phép; ' +
  "giới hạn khoảng 30 dòng, mỗi dòng một việc cụ thể, xuống dòng bằng \\n trong chuỗi JSON. " +
  "Tự thay số kiểm tra, đừng bịa số; kiểm tra nghiệm/điều kiện rồi mới kết luận. " +
  'Đáp án viết ngắn gọn ("x = 5; y = -1", "vô nghiệm"). ' +
  "Trả JSON đúng cấu trúc, gọn." +
  gradeRule(grade) +
  FORMAT_RULE +
  "\n\nVÍ DỤ MẪU về cấu trúc và trình bày — chỉ lấy CẤU TRÚC, TUYỆT ĐỐI KHÔNG sao chép số liệu hay nội dung của đề mẫu sang đề khác:\n" +
  `Đề mẫu: ${SOLUTION_SAMPLE.problem}\n\nLời giải mẫu:\n${SOLUTION_SAMPLE.solution}\n\nĐáp án mẫu: ${SOLUTION_SAMPLE.expectedAnswer}`;

const extrasSystem =
  "Đề bài và đáp án đã có dưới đây. Viết 3 phần ĐỒNG THỜI, KHÔNG giải lại, KHÔNG đổi đáp án: " +
  '"commonMistakes": 2–3 lỗi học sinh hay mắc với chính đề này; ' +
  '"gradingGuide": hướng dẫn chấm; ' +
  '"hints": đúng 4 cấp (cấp 1 nhắc kiến thức, cấp 2 định hướng, cấp 3 gợi ý thao tác, cấp 4 lời giải chi tiết) — cấp 1–3 KHÔNG nêu đáp án cuối. ' +
  "Mỗi mục câu đủ chủ vị, ngắn, có dấu tiếng Việt đầy đủ. Trả JSON đúng cấu trúc." +
  FORMAT_JSON;

const mergedSystem = (grade: number): string =>
  coreSystem(grade) +
  "\n\nSAU KHI GIẢI XONG, viết tiếp vào CÙNG JSON 3 phần (KHÔNG giải lại, KHÔNG đổi đáp án vừa giải): " +
  '"commonMistakes": 2–3 lỗi học sinh hay mắc với chính đề này; ' +
  '"gradingGuide": hướng dẫn chấm; ' +
  '"hints": đúng 4 cấp (cấp 1 nhắc kiến thức, cấp 2 định hướng, cấp 3 gợi ý thao tác, cấp 4 lời giải chi tiết) — cấp 1–3 KHÔNG nêu đáp án cuối. ' +
  "Mỗi mục câu đủ chủ vị, ngắn, có dấu tiếng Việt đầy đủ." +
  FORMAT_JSON;

const VI =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
function unaccented(extras: z.infer<typeof extrasSchema>): boolean {
  const t = [
    extras.commonMistakes,
    extras.gradingGuide,
    Object.values(extras.hints).join(" "),
  ].join(" ");
  return t.length > 30 && !VI.test(t);
}

function solutionFromDetail(detail: string): string | null {
  const m = /(?:Đáp án đúng là|nghiệm đúng là)\s*(.+)$/.exec(detail);
  if (!m) return null;
  const s = m[1].trim().replace(/\.+$/, "").trim();
  return /\d/.test(s) ? s : null;
}

function finalizeAnswer(draft: GeneratedSolution): void {
  if (!draft.expectedAnswer.trim()) {
    throw new Error("AI chưa giải ra đáp án — bấm Làm lại.");
  }
  if (isJunkAnswer(draft.expectedAnswer)) {
    throw new Error(
      `Đáp án "${draft.expectedAnswer.slice(0, 60)}" không phải kết quả cụ thể — bấm Làm lại.`,
    );
  }
  if (!/\d/.test(draft.expectedAnswer)) {
    if (
      /vô\s*(?:số\s*)?nghiệm/i.test(draft.expectedAnswer) &&
      hasUniqueSolution(draft.content)
    ) {
      throw new Error(
        `Đáp án "${draft.expectedAnswer.slice(0, 60)}" sai: bài có nghiệm duy nhất — bấm Làm lại.`,
      );
    }
    return;
  }

  const check = verifyFinalAnswer({
    questionText: draft.content,
    finalAnswer: draft.expectedAnswer,
  });
  if (!check.definiteError) return;

  const solved = solutionFromDetail(check.detail);
  const recheck = solved
    ? verifyFinalAnswer({ questionText: draft.content, finalAnswer: solved })
    : null;
  if (solved && recheck?.status === "verified") {
    draft.expectedAnswer = solved;
    return;
  }
  throw new Error(`Đáp án không thỏa đề (${check.detail}) — bấm Làm lại.`);
}

async function askExtras(
  user: string,
  grade?: number,
): Promise<z.infer<typeof extrasSchema>> {
  let extras = await chatJSON(
    [
      { role: "system", content: extrasSystem + gradeRule(grade) },
      { role: "user", content: user },
    ],
    extrasSchema,
    EXTRAS_JSON_SCHEMA,
  );
  if (unaccented(extras)) {
    extras = await chatJSON(
      [
        {
          role: "system",
          content: `${extrasSystem}\n\nLẦN SỬA: phần bạn vừa trả KHÔNG có dấu tiếng Việt. Viết lại TOÀN BỘ có dấu đầy đủ.`,
        },
        { role: "user", content: user },
      ],
      extrasSchema,
      EXTRAS_JSON_SCHEMA,
    );
  }
  return extras;
}

export type SolutionPartial = Pick<
  GeneratedSolution,
  "expectedAnswer" | "referenceSolution"
>;

export async function generateSolutionDraft(
  input: {
    content: string;
    grade?: number;
    topic?: string;
  },
  onPartial?: (partial: SolutionPartial) => void,
): Promise<GeneratedSolution> {
  const grade = input.grade ?? 9;
  const user = `Đề bài: ${input.content}${input.topic ? `\nChủ đề: ${input.topic}` : ""}`;

  const merged = await chatJSON(
    [
      { role: "system", content: mergedSystem(grade) },
      { role: "user", content: user },
    ],
    mergedSolutionSchema,
    MERGED_JSON_SCHEMA,
    onPartial && {
      onText: (soFar) =>
        onPartial({
          expectedAnswer: partialJsonString(soFar, "expectedAnswer"),
          referenceSolution: partialJsonString(soFar, "referenceSolution"),
        }),
    },
  );

  const draft: GeneratedSolution = { ...merged, content: input.content };

  finalizeAnswer(draft);

  const extrasMissing =
    !draft.commonMistakes.trim() ||
    !draft.gradingGuide.trim() ||
    Object.values(draft.hints).some((hint) => !hint.trim());

  if (unaccented(draft) || extrasMissing) {
    const extras = await askExtras(
      `${user}\n\nĐáp án (bám đúng, KHÔNG đổi): ${draft.expectedAnswer}\nLời giải: ${draft.referenceSolution}`,
      grade,
    );
    return { ...draft, ...extras };
  }
  return draft;
}
