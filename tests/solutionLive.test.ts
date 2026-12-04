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
  it("giải hệ phương trình cộng đại số: đáp án + lời giải + phần phụ", async () => {
    const partials: string[] = [];
    const draft = await generateSolutionDraft(
      {
        content:
          "Giải hệ phương trình sau bằng phương pháp cộng đại số:\n" +
          "$$\\begin{cases} 3x + 2y = 6 \\\\ 2x - 2y = 14 \\end{cases}$$",
        grade: 9,
      },
      (partial) => partials.push(partial.referenceSolution),
    );

    expect(partials.length).toBeGreaterThan(5);
    expect(draft.referenceSolution.startsWith(partials.at(-1) ?? "x")).toBe(
      true,
    );

    // Đáp án đúng: x = 4, y = -3 (3·4 + 2·(−3) = 6; 2·4 − 2·(−3) = 14).
    console.log("Đáp án:", JSON.stringify(draft.expectedAnswer));
    expect(draft.expectedAnswer.trim().length).toBeGreaterThan(0);
    const nums = (draft.expectedAnswer.match(/-?\d+(\.\d+)?/g) ?? []).map(
      Number,
    );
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
  }, 300_000);

  it("đề bài sông Hồng: lời giải cấu trúc mục + đáp án 15/5, không dính số mẫu", async () => {
    const draft = await generateSolutionDraft({
      content:
        "Dọc hai bờ sông Hồng là gần 30 di tích lịch sử - văn hóa và hàng chục làng nghề truyền thống. " +
        "Để đánh thức du lịch sông Hồng, thủ đô Hà Nội đã ra mắt nhiều tour du thuyền trên sông.\n" +
        "- Tour “Chào Đón Ánh Dương” du thuyền xuôi dòng 25km, ngược dòng 15km hết 2 giờ 45 phút.\n" +
        "- Tour “Vệt Nắng Hoàng Hôn” du thuyền xuôi dòng 30km, ngược dòng 20km hết 3 giờ 30 phút.\n" +
        "Tính vận tốc riêng của du thuyền và vận tốc dòng nước chảy (biết vận tốc riêng của du thuyền và vận tốc dòng nước chảy không đổi).",
      grade: 9,
    });

    // Đáp án: x = 15 km/h, y = 5 km/h.
    expect(draft.expectedAnswer).toContain("15");
    expect(draft.expectedAnswer).toContain("5");

    // Cấu trúc mục đánh số theo lời giải mẫu.
    expect(draft.referenceSolution).toMatch(/(^|\n)1\. /);
    expect(draft.referenceSolution).toMatch(/Kết luận/);

    // Đề trùng đề mẫu → kiểm tra không copy lời văn đề vào lời giải.
    expect(draft.referenceSolution).not.toContain("di tích");

    console.log("Đáp án sông Hồng:", draft.expectedAnswer);
    console.log(
      "Lời giải sông Hồng (500 đầu):",
      draft.referenceSolution.slice(0, 500),
    );
  }, 300_000);
});
