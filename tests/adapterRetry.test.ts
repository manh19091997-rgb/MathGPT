import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  analyzeAnswerWithAI,
  type AnalyzeAnswerContext,
} from "@/lib/ai/adapter";

const FEEDBACK = {
  missingStep: null,
  stepStatus: "CORRECT",
  errorKind: null,
  comment: "Bài làm đúng.",
  errorLocation: null,
  errorLine: null,
  explanation: null,
  guidingQuestion: null,
  nextHint: null,
  verificationStatus: "verified",
};

function makeContext(): AnalyzeAnswerContext {
  return {
    problemContent: "Giải phương trình: 2x + 4 = 10",
    expectedAnswer: "x = 3",
    referenceSolution: "2x = 6 nên x = 3",
    gradingGuide: "",
    commonMistakes: "",
    lines: ["2x + 4 = 10", "2x = 6", "x = 3"],
    errorLine: null,
    verification: {
      method: "none",
      status: "verified",
      definiteError: false,
      detail: "Đúng.",
    },
    errorRepeatCount: 0,
    maxHintLevel: 3,
    referenceMaterials: [],
  };
}

function completionResponse(content: string): Response {
  return Response.json({ choices: [{ message: { content } }] });
}

function requestBody(call: unknown[]): {
  messages: Array<{ role: string; content: string }>;
} {
  const init = call[1] as RequestInit;
  return JSON.parse(String(init.body));
}

describe("retry khi OpenAI trả JSON cắt hoặc timeout", () => {
  const originalKey = process.env.OPENAI_API_KEY;

  beforeEach(() => {
    process.env.OPENAI_API_KEY = "test-key";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalKey === undefined) {
      delete process.env.OPENAI_API_KEY;
    } else {
      process.env.OPENAI_API_KEY = originalKey;
    }
  });

  it("JSON rỗng → gọi lại kèm hint và trả kết quả", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(completionResponse(""))
      .mockResolvedValueOnce(completionResponse(JSON.stringify(FEEDBACK)));
    vi.stubGlobal("fetch", fetchMock);

    const result = await analyzeAnswerWithAI(makeContext());

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(
      requestBody(fetchMock.mock.calls[1]).messages.at(-1)?.content,
    ).toContain("JSON NGẮN GỌN");
    expect(result.stepStatus).toBe("CORRECT");
  });

  it("timeout → gọi lại và trả kết quả", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(() =>
        Promise.reject(new DOMException("timeout", "TimeoutError")),
      )
      .mockResolvedValueOnce(completionResponse(JSON.stringify(FEEDBACK)));
    vi.stubGlobal("fetch", fetchMock);

    const result = await analyzeAnswerWithAI(makeContext());

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.stepStatus).toBe("CORRECT");
  });

  it("lỗi server → không retry", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("boom", { status: 500 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(analyzeAnswerWithAI(makeContext())).rejects.toThrow(
      "Lỗi OpenAI 500",
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("sai cấu trúc schema → không retry", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(completionResponse(JSON.stringify({ bogus: 1 })));
    vi.stubGlobal("fetch", fetchMock);

    await expect(analyzeAnswerWithAI(makeContext())).rejects.toThrow(
      "Phản hồi AI không đúng cấu trúc",
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("missingStep — AI chấm thiếu bước phải chỉ ra bước cụ thể", () => {
  const originalKey = process.env.OPENAI_API_KEY;
  beforeEach(() => {
    process.env.OPENAI_API_KEY = "test-key";
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originalKey;
  });

  const incomplete = (missingStep: string | null) => ({
    ...FEEDBACK,
    missingStep,
    stepStatus: "PARTIALLY_CORRECT",
    errorKind: "INCOMPLETE",
    comment: "Em cần bổ sung thêm bước.",
  });

  it("không nêu được bước cụ thể → bỏ nhãn thiếu bước", async () => {
    for (const step of [null, "Cần thêm phần giải thích rõ ràng hơn"]) {
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            completionResponse(JSON.stringify(incomplete(step))),
          ),
      );
      const result = await analyzeAnswerWithAI(makeContext());
      expect(result.stepStatus).toBe("CORRECT");
      expect(result.errorKind).toBeNull();
      expect(result).not.toHaveProperty("missingStep");
    }
  });

  it("bài không chứa đáp án đúng → không bỏ nhãn thiếu bước", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          completionResponse(JSON.stringify(incomplete(null))),
        ),
    );
    const result = await analyzeAnswerWithAI({
      ...makeContext(),
      lines: ["2x + 4 = 10", "2x = 6", "x = 2"],
    });
    expect(result.errorKind).toBe("INCOMPLETE");
  });

  it("đúng một phần nhưng không gọi tên lỗi, bài có đáp án → đúng", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          completionResponse(
            JSON.stringify({ ...incomplete(null), errorKind: null }),
          ),
        ),
    );
    const result = await analyzeAnswerWithAI({
      ...makeContext(),
      lines: ["2x + 4 = 10", "2x = 6", "Vậy x = 6 : 2 = 3"],
    });
    expect(result.stepStatus).toBe("CORRECT");
  });

  it("đáp án chỉ là tiền tố của biểu thức dài hơn → không hạ thành đúng", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          completionResponse(JSON.stringify(incomplete(null))),
        ),
    );
    const result = await analyzeAnswerWithAI({
      ...makeContext(),
      expectedAnswer: "A = 4",
      lines: ["A = x^2 + 4 - x^2 - 4x", "A = 4 - 4x"],
    });
    expect(result.errorKind).toBe("INCOMPLETE");
  });

  it("bài chứng minh → không hạ thành đúng dù có câu kết luận", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          completionResponse(JSON.stringify(incomplete(null))),
        ),
    );
    const result = await analyzeAnswerWithAI({
      ...makeContext(),
      problemContent: "Cho tam giác ABC cân tại A. Chứng minh AM ⊥ BC.",
      expectedAnswer: "AM ⊥ BC",
      lines: ["ΔABM = ΔACM (g.c.g)", "Vậy AM ⊥ BC"],
    });
    expect(result.errorKind).toBe("INCOMPLETE");
    const body = JSON.parse(vi.mocked(fetch).mock.calls[0][1]!.body as string);
    expect(body.model).toBe("gpt-4.1");
  });

  it("đổi chỗ giá trị hai ẩn → không hạ thành đúng", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          completionResponse(JSON.stringify(incomplete(null))),
        ),
    );
    const result = await analyzeAnswerWithAI({
      ...makeContext(),
      expectedAnswer: "x = 4, y = -3",
      lines: ["5x = 20", "x = -3, y = 4"],
    });
    expect(result.errorKind).toBe("INCOMPLETE");
  });

  it("nêu bước cụ thể → giữ thiếu bước", async () => {
    for (const step of [
      "Chia hai vế cho 2: x = 3",
      "Thay x vào phương trình đầu để tìm y",
    ]) {
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            completionResponse(JSON.stringify(incomplete(step))),
          ),
      );
      const result = await analyzeAnswerWithAI(makeContext());
      expect(result.errorKind).toBe("INCOMPLETE");
    }
  });
});
