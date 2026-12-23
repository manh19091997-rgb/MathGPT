import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  analyzeAnswerWithAI,
  type AnalyzeAnswerContext,
} from "@/lib/ai/adapter";

const LEAKY = {
  missingStep: null,
  stepStatus: "PARTIALLY_CORRECT",
  errorKind: "INCOMPLETE",
  comment:
    "Em đã biến đổi đúng ở Dòng 2. Tuy nhiên bài còn thiếu trường hợp m = -1 nên kết luận chưa đầy đủ.",
  errorLocation: null,
  errorLine: null,
  explanation: null,
  guidingQuestion: "Em thử thay m = -1 vào Dòng 2 xem hệ thế nào?",
  nextHint: null,
  verificationStatus: "partial",
};

function context(): AnalyzeAnswerContext {
  return {
    problemContent:
      "Giải và biện luận hệ phương trình mx + y = 1, x + my = 1 theo m.",
    expectedAnswer:
      "m ≠ ±1: x = y = 1/(m + 1); m = 1: vô số nghiệm; m = -1: vô nghiệm",
    referenceSolution: "",
    gradingGuide: "",
    commonMistakes: "",
    lines: ["Từ phương trình thứ hai: x = 1 - my", "(1 - m²)y = 1 - m"],
    errorLine: null,
    verification: {
      method: "none",
      status: "unverified",
      definiteError: false,
      detail: "",
    },
    errorRepeatCount: 0,
    maxHintLevel: 2,
  };
}

const reply = (content: unknown) =>
  Response.json({ choices: [{ message: { content: JSON.stringify(content) } }] });

describe("lộ đáp án → nhờ AI viết lại, vẫn lộ thì bỏ câu", () => {
  const originalKey = process.env.OPENAI_API_KEY;
  beforeEach(() => {
    process.env.OPENAI_API_KEY = "test-key";
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    process.env.OPENAI_API_KEY = originalKey;
  });

  it("viết lại sạch → giữ ý hướng dẫn bằng lời", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(reply(LEAKY))
      .mockResolvedValueOnce(
        reply({
          comment:
            "Em đã biến đổi đúng ở Dòng 2. Tuy nhiên bài còn thiếu trường hợp giá trị m làm hệ số của y bằng 0 nên kết luận chưa đầy đủ.",
          explanation: null,
          guidingQuestion:
            "Em thử tìm giá trị m làm hệ số ở Dòng 2 bằng 0 rồi xem hệ thế nào?",
          nextHint: null,
        }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const result = await analyzeAnswerWithAI(context());
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const rewriteBody = JSON.parse(String(fetchMock.mock.calls[1][1].body));
    expect(rewriteBody.messages[1].content).toContain('"m = -1"');
    expect(result.comment).toContain("hệ số của y bằng 0");
    expect(result.guidingQuestion).toContain("hệ số ở Dòng 2 bằng 0");
    expect(result.comment).not.toContain("-1");
  });

  it("viết lại vẫn lộ → bỏ câu lộ, giữ câu sạch", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(reply(LEAKY))
        .mockResolvedValueOnce(
          reply({
            comment: LEAKY.comment,
            explanation: null,
            guidingQuestion: LEAKY.guidingQuestion,
            nextHint: null,
          }),
        ),
    );
    const result = await analyzeAnswerWithAI(context());
    expect(result.comment).toBe("Em đã biến đổi đúng ở Dòng 2.");
    expect(result.guidingQuestion).toBeNull();
  });

  const lineRefContext = () => ({
    ...context(),
    problemContent: "Giải hệ: 2x - y = 5 và 3x + 2y = 11",
    expectedAnswer: "x = 3, y = 1",
    referenceSolution: "",
    lines: ["y = 2x + 5", "3x + 2(2x + 5) = 11"],
    errorLine: null,
  });
  const LINE_REF_LEAKY = {
    ...LEAKY,
    comment: "Ở dòng 1 em sai dấu. Đáp án phải có y = 1.",
    explanation: null,
    guidingQuestion: null,
    nextHint: null,
  };

  it("viết lại giữ số dòng trùng với đáp án", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(reply(LINE_REF_LEAKY))
      .mockResolvedValueOnce(
        reply({
          comment: "Ở dòng ⟦A⟧ em sai dấu. Em tính lại y nhé.",
          explanation: null,
          guidingQuestion: null,
          nextHint: null,
        }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const result = await analyzeAnswerWithAI(lineRefContext());
    const rewriteBody = JSON.parse(String(fetchMock.mock.calls[1][1].body));
    expect(rewriteBody.messages[1].content).toContain("Ở dòng ⟦A⟧ em sai dấu.");
    expect(result.comment).toBe("Ở dòng 1 em sai dấu. Em tính lại y nhé.");
  });

  it("viết lại làm mất số dòng → bỏ bản viết lại, giữ câu gốc sạch", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(reply(LINE_REF_LEAKY))
        .mockResolvedValueOnce(
          reply({
            comment: "Ở dòng  em sai dấu. Em tính lại y nhé.",
            explanation: null,
            guidingQuestion: null,
            nextHint: null,
          }),
        ),
    );
    const result = await analyzeAnswerWithAI(lineRefContext());
    expect(result.comment).toBe("Ở dòng 1 em sai dấu.");
  });

  it("viết lại lỗi → bỏ câu lộ", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(reply(LEAKY))
        .mockResolvedValueOnce(new Response("err", { status: 500 })),
    );
    const result = await analyzeAnswerWithAI(context());
    expect(result.comment).toBe("Em đã biến đổi đúng ở Dòng 2.");
  });

  it("viết lại treo quá 8 giây → hủy request, không gọi lại, bỏ câu lộ", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(reply(LEAKY))
      .mockImplementationOnce(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener("abort", () =>
              reject(init.signal?.reason),
            );
          }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const started = Date.now();
    const result = await analyzeAnswerWithAI(context());
    const elapsed = Date.now() - started;
    expect(elapsed).toBeGreaterThanOrEqual(7_500);
    expect(elapsed).toBeLessThan(12_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][1].signal.aborted).toBe(true);
    expect(result.comment).toBe("Em đã biến đổi đúng ở Dòng 2.");
  }, 20_000);

  it("không lộ → không gọi viết lại", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      reply({ ...LEAKY, comment: "Em đã biến đổi đúng ở Dòng 2.", guidingQuestion: null }),
    );
    vi.stubGlobal("fetch", fetchMock);
    await analyzeAnswerWithAI(context());
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
