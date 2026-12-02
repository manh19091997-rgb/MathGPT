import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { analyzeAnswerWithAI, chatWithTutor, reconcileFeedback } from "@/lib/ai/adapter";

const hasKey = Boolean(process.env.OPENAI_API_KEY);

describe.skipIf(!hasKey)("gia sư AI — request thật", () => {
  it(
    "đáp số -+5 mà kiểm chứng đã xác nhận đúng → AI chấm CORRECT, không chínch nhắc",
    async () => {
      const verification = {
        method: "substitution" as const,
        status: "verified" as const,
        definiteError: false,
        detail: "Nghiệm x = -5 thỏa mãn phương trình — đáp số đúng.",
      };
      const fb = reconcileFeedback(
        await analyzeAnswerWithAI({
          problemContent: "Giải phương trình x + 3 = -2",
          expectedAnswer: "x = -5",
          referenceSolution: "Chuyển vế: x = -2 - 3 = -5",
          gradingGuide: "",
          commonMistakes: "",
          lines: ["x = -+5"],
          errorLine: null,
          verification,
          errorRepeatCount: 0,
          maxHintLevel: 2,
          referenceMaterials: [],
        }),
        verification,
      );
      console.log("analyze:", JSON.stringify(fb));
      expect(["CORRECT", "PARTIALLY_CORRECT"]).toContain(fb.stepStatus);
      if (fb.stepStatus !== "CORRECT") {
        expect(["PRESENTATION_ERROR", "INCOMPLETE"]).toContain(fb.errorKind);
      }
      expect(fb.errorKind).not.toBe("ALGEBRA_ERROR");
      expect(fb.errorKind).not.toBe("CALCULATION_ERROR");
    },
    60_000,
  );

  it(
    "chat có dòng [KIỂM] sự thật → AI xác nhận bài đúng, không phán oan",
    async () => {
      const answer = await chatWithTutor({
        problemContent: "Giải phương trình x + 3 = -2",
        answerLines: ["x = -+5"],
        maxHintLevel: 2,
        history: [],
        message: "Em trả lời x = -+5 có đúng không thầy?",
        internalNotes: [
          "Dòng 1: ĐÚNG — Nghiệm x = -5 thỏa mãn phương trình — đáp số đúng.",
        ],
        referenceMaterials: [],
      });
      console.log("chat:", answer);
      expect(answer.length).toBeGreaterThan(0);
      expect(answer).toMatch(/đúng/i);
    },
    60_000,
  );

  it(
    "một dòng duy nhất: không bịa số dòng (Dòng 2+), explanation mỗi phần một dòng",
    async () => {
      const fb = await analyzeAnswerWithAI({
        problemContent:
          "Giải hệ phương trình bằng phép cộng đại số: $$\\begin{cases} 3x + 2y = 6 \\\\ 2x - 2y = 14 \\end{cases}$$",
        expectedAnswer: "x = 4, y = -3",
        referenceSolution:
          "Cộng hai vế hai phương trình: 5x = 20 nên x = 4; thay vào được y = -3.",
        gradingGuide: "",
        commonMistakes: "- Cộng sai vế phải khi cộng hai phương trình",
        lines: ["5x = -20"],
        errorLine: null,
        verification: {
          method: "none",
          status: "unverified",
          definiteError: false,
          detail: "Bài làm chưa đủ cơ sở để kiểm chứng độc lập.",
        },
        errorRepeatCount: 0,
        maxHintLevel: 2,
        referenceMaterials: [],
      });
      console.log("location:", fb.errorLocation);
      console.log("explanation:", JSON.stringify(fb.explanation));
      expect(fb.errorLocation ?? "").not.toMatch(/Dòng\s*[2-9]/);
      expect(fb.explanation ?? "").toMatch(
        /phần đúng[\s\S]*\n[\s\S]*phần sai/i,
      );
    },
    60_000,
  );

  it(
    "có lời giải nhưng thiếu bước → PARTIALLY + INCOMPLETE, nêu tên bước thiếu",
    async () => {
      const verification = {
        method: "system_substitution" as const,
        status: "verified" as const,
        definiteError: false,
        detail: "Thay (x = 4, y = -3) vào hệ: cả hai phương trình thỏa — nghiệm đúng.",
      };
      const fb = reconcileFeedback(
        await analyzeAnswerWithAI({
          problemContent:
            "Giải hệ phương trình bằng phép cộng đại số: $$\\begin{cases} 3x + 2y = 6 \\\\ 2x - 2y = 14 \\end{cases}$$",
          expectedAnswer: "x = 4, y = -3",
          referenceSolution:
            "Cộng hai vế hai phương trình: 5x = 20 nên x = 4; thay vào được y = -3.",
          gradingGuide: "",
          commonMistakes: "",
          lines: ["5x = 20", "x = 4, y = -3"],
          errorLine: null,
          verification,
          errorRepeatCount: 0,
          maxHintLevel: 2,
          referenceMaterials: [],
        }),
        verification,
      );
      console.log("answerOnly-thin:", JSON.stringify(fb));
      expect(fb.stepStatus).toBe("PARTIALLY_CORRECT");
      expect(fb.errorKind).toBe("INCOMPLETE");
      expect(fb.comment).toMatch(/thiếu|bổ sung/i);
      expect(fb.guidingQuestion).not.toBeNull();
      expect(fb.comment).not.toMatch(/PHẦN SAI/);
    },
    60_000,
  );
});
