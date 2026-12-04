import { describe, expect, it, vi } from "vitest";

import { chatWithTutor } from "@/lib/ai/adapter";
import { saveTutorFeedback, type TutorContext } from "@/lib/db/tutor";
import { answerTutorChat } from "@/lib/tutor/chat";
import { LEAK_CUT } from "@/lib/tutor/triage";

vi.mock("next/server", () => ({ after: (task: () => unknown) => task() }));
vi.mock("@/lib/db/tutor", () => ({ saveTutorFeedback: vi.fn(async () => {}) }));
vi.mock("@/lib/ai/adapter", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai/adapter")>()),
  chatWithTutor: vi.fn(),
}));

const problem = "Giải phương trình: 3x + 5 = 20 và kết luận nghiệm.";

const context: TutorContext = {
  problemContent: problem,
  expectedAnswer: "x = 5",
  referenceSolution: "",
  gradingGuide: "",
  commonMistakes: "",
  hints: {},
  aiEnabled: true,
  hintsEnabled: true,
  maxHintLevel: 2,
  showSolutionAfterSubmit: false,
  answerOpenAt: null,
  submitted: false,
  assignmentOpen: true,
  submissionId: "sub-1",
  answer: "3x = 15",
  referenceMaterials: [],
};

describe("answerTutorChat — lưu bài làm kèm phản hồi", () => {
  it("câu triage vẫn lưu answer của học sinh", async () => {
    const { source } = await answerTutorChat(context, {
      message: problem,
      history: [],
    });
    expect(source).toBe("triage");
    expect(saveTutorFeedback).toHaveBeenCalledWith(
      expect.objectContaining({
        submissionId: "sub-1",
        kind: "explain",
        answer: "3x = 15",
      }),
    );
  });
});

describe("answerTutorChat — chặn lộ đáp án", () => {
  const ask = { message: "Em làm tiếp thế nào ạ?", history: [] };
  const SAFE =
    "Em đã chuyển vế đúng rồi, giờ em nghĩ xem cần làm phép tính gì với hệ số đứng trước x nhé.";
  const LEAK = "Vậy x = 5.";
  const reply = vi.mocked(chatWithTutor);

  it("câu lộ nằm trong câu trả lời dài → cắt câu đó, giữ phần còn lại", async () => {
    reply.mockReset().mockResolvedValueOnce(`${SAFE} ${LEAK}`);
    const { answer, source } = await answerTutorChat(context, ask);
    expect(source).toBe("trimmed");
    expect(answer).toBe(SAFE);
    expect(reply).toHaveBeenCalledTimes(1);
  });

  it("cắt xong chỉ còn mẩu quá ngắn → nhờ AI viết lại", async () => {
    reply
      .mockReset()
      .mockResolvedValueOnce(`Đúng rồi em. ${LEAK}`)
      .mockResolvedValueOnce(SAFE);
    const { answer, source } = await answerTutorChat(context, ask);
    expect(source).toBe("ai_rewrite");
    expect(answer).toBe(SAFE);
    expect(reply).toHaveBeenCalledTimes(2);
  });

  it("viết lại vẫn lộ → câu cố định, không lọt số", async () => {
    reply
      .mockReset()
      .mockResolvedValueOnce(LEAK)
      .mockResolvedValueOnce(
        "Em chia cả hai vế cho 3 là xong, kết quả cuối cùng x = 5 đó em.",
      );
    const { answer, source } = await answerTutorChat(context, ask);
    expect(source).toBe("leak_cut");
    expect(LEAK_CUT).toContain(answer);
  });

  it("cấp gợi ý 4 được giải chi tiết → giữ nguyên câu trả lời", async () => {
    reply.mockReset().mockResolvedValueOnce(LEAK);
    const { answer, source } = await answerTutorChat(
      { ...context, maxHintLevel: 4 },
      ask,
    );
    expect(source).toBe("ai");
    expect(answer).toBe(LEAK);
  });
});
