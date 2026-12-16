import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { chatJSON } from "@/lib/ai/vision";

const schema = z.object({ answer: z.string() });
const JSON_SCHEMA = {
  type: "object",
  properties: { answer: { type: "string" } },
  required: ["answer"],
  additionalProperties: false,
};
const messages = [{ role: "user" as const, content: "giải" }];

function sse(deltas: string[], finish = "stop"): string {
  return [
    ...deltas.map(
      (content) =>
        `data: ${JSON.stringify({ choices: [{ delta: { content }, finish_reason: null }] })}\n\n`,
    ),
    `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: finish }] })}\n\n`,
    "data: [DONE]\n\n",
  ].join("");
}

function streamed(body: string, chunkSize: number): Response {
  const bytes = new TextEncoder().encode(body);
  return new Response(
    new ReadableStream({
      start(controller) {
        for (let i = 0; i < bytes.length; i += chunkSize) {
          controller.enqueue(bytes.slice(i, i + chunkSize));
        }
        controller.close();
      },
    }),
  );
}

describe("chatJSON — đọc stream của OpenAI", () => {
  vi.stubEnv("OPENAI_API_KEY", "test-key");
  afterEach(() => vi.unstubAllGlobals());

  it("gói bị cắt ngang giữa dòng vẫn ghép đúng, onText nhận phần dài dần", async () => {
    const deltas = ['{"ans', 'wer": "x = ', "5 và chữ có dấu ở", ' giữa"}'];
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => streamed(sse(deltas), 7)),
    );
    const seen: string[] = [];
    const result = await chatJSON(messages, schema, JSON_SCHEMA, {
      onText: (soFar) => seen.push(soFar),
    });
    expect(result.answer).toBe("x = 5 và chữ có dấu ở giữa");
    expect(seen).toHaveLength(deltas.length);
    expect(seen.at(-1)).toBe(deltas.join(""));
    expect(seen.every((s, i) => i === 0 || s.startsWith(seen[i - 1]))).toBe(
      true,
    );
  });

  it("lần đầu hết token (finish_reason length) → gọi lại và dùng kết quả lần hai", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(streamed(sse(['{"answer": "dở"}'], "length"), 5))
      .mockResolvedValueOnce(streamed(sse(['{"answer": "đủ"}']), 5));
    vi.stubGlobal("fetch", fetchMock);
    const result = await chatJSON(messages, schema, JSON_SCHEMA, {
      onText: () => {},
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.answer).toBe("đủ");
  });

  it("không truyền onText → gọi không stream, đọc JSON như cũ", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        choices: [{ message: { content: '{"answer": "x = 5"}' } }],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await chatJSON(messages, schema, JSON_SCHEMA);
    expect(result.answer).toBe("x = 5");
    const sent = JSON.parse(
      (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1]
        .body as string,
    );
    expect(sent.stream).toBe(false);
  });
  it("lỗi 429 → chờ rồi gửi lại y nguyên, không kèm thông báo JSON sai", async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("rate limited", { status: 429 }))
      .mockResolvedValueOnce(
        Response.json({ choices: [{ message: { content: '{"answer":"ok"}' } }] }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const pending = chatJSON(messages, schema, JSON_SCHEMA);
    await vi.advanceTimersByTimeAsync(3000);
    await expect(pending).resolves.toEqual({ answer: "ok" });
    vi.useRealTimers();
    const first = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    const second = JSON.parse(String(fetchMock.mock.calls[1][1].body));
    expect(second.messages).toEqual(first.messages);
  });
});
