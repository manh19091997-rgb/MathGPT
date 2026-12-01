import { describe, expect, it, vi } from "vitest";

// vision.ts là server-only — mock để vitest chạy được ngoài Next.
vi.mock("server-only", () => ({}));

import { generateSolutionDraft } from "@/lib/ai/vision";

/**
 * Test REQUEST THẬT với OpenAI (rule "Định nghĩa xong" trong AGENTS.md).
 * Chạy khi có OPENAI_API_KEY: `npx vitest run tests/solutionLive.test.ts`.
 * Tốn vài lượt gọi API thật — KHÔNG chạy trong suite CI thường.
 */
const hasKey = Boolean(process.env.OPENAI_API_KEY);

describe.skipIf(!hasKey)("generateSolutionDraft — request thật", () => {
  it(
    "giải hệ phương trình cộng đại số: đáp án + lời giải + phần phụ",
    async () => {
      const draft = await generateSolutionDraft({
        content:
          "Giải hệ phương trình sau bằng phương pháp cộng đại số:\n" +
          "$$\\begin{cases} 3x + 2y = 6 \\\\ 2x - 2y = 14 \\end{cases}$$",
        grade: 9,
      });

      // Đáp án đúng: x = 4, y = -3 (3·4 + 2·(−3) = 6; 2·4 − 2·(−3) = 14).
      console.log("Đáp án:", JSON.stringify(draft.expectedAnswer));
      expect(draft.expectedAnswer.trim().length).toBeGreaterThan(0);
      const nums = (draft.expectedAnswer.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
      expect(nums).toContain(4);
      expect(nums).toContain(-3);

      // Lời giải đủ dài + chứa số đáp án.
      expect(draft.referenceSolution.length).toBeGreaterThan(50);
      expect(draft.referenceSolution).toContain("4");

      // Phần phụ (call 2) đã điền + không cắt cụt.
      expect(draft.hints[1].length).toBeGreaterThan(5);
      expect(draft.gradingGuide.length).toBeGreaterThan(10);
      expect(draft.commonMistakes.length).toBeGreaterThan(10);

      // Không còn ký tự điều khiển / \[...\\] thừa.
      expect(draft.content).not.toMatch(/[\t\f\b\v]/);
      console.log("Đáp án:", draft.expectedAnswer);
      console.log("Lời giải (300 đầu):", draft.referenceSolution.slice(0, 300));
    },
    300_000,
  );
});
