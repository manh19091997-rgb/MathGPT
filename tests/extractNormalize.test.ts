import { describe, expect, it } from "vitest";

import {
  fixCasesLineBreaks,
  isJunkAnswer,
  normalizeDelimiters,
  normalizeExtractedProblem,
} from "@/lib/ai/extractNormalize";

describe("isJunkAnswer", () => {
  it("chấp nhận đáp án có số", () => {
    expect(isJunkAnswer("x = 5; y = -1")).toBe(false);
    expect(isJunkAnswer("3.5")).toBe(false);
  });

  it("chấp nhận đáp án ngắn dạng chữ và từ khóa hợp lệ", () => {
    expect(isJunkAnswer("vô nghiệm")).toBe(false);
    expect(isJunkAnswer("Vô số nghiệm")).toBe(false);
    expect(isJunkAnswer("chứng minh được")).toBe(false);
  });

  it("bắt câu mô tả dài không có số", () => {
    expect(
      isJunkAnswer("Giá trị của x và y trong hệ phương trình trên."),
    ).toBe(true);
    expect(isJunkAnswer("Đáp án là kết quả bài toán nêu trên")).toBe(true);
  });
});

describe("fixCasesLineBreaks", () => {
  it("sửa \\ đơn lẻ thành \\\\ trong cases", () => {
    const input = "\\begin{cases} 3x + 2y = 6 \\ 2x - 2y = 14 \\end{cases}";
    expect(fixCasesLineBreaks(input)).toBe(
      "\\begin{cases} 3x + 2y = 6 \\\\ 2x - 2y = 14 \\end{cases}",
    );
  });

  it("giữ nguyên \\\\ đã đúng và lệnh \\frac", () => {
    const input =
      "\\begin{cases} x = 1 \\\\ y = \\frac{1}{2} \\end{cases}";
    expect(fixCasesLineBreaks(input)).toBe(input);
  });

  it("không đụng text ngoài cases", () => {
    const input = "a \\ b";
    expect(fixCasesLineBreaks(input)).toBe(input);
  });
});

describe("normalizeDelimiters", () => {
  it("đổi \\[...\\] thành $$...$$", () => {
    expect(normalizeDelimiters("\\[x + 1 = 2\\]")).toBe("$$x + 1 = 2$$");
  });

  it("giữ nguyên $$...$$ và $...$", () => {
    expect(normalizeDelimiters("$$x=1$$ và $y=2$")).toBe("$$x=1$$ và $y=2$");
  });
});

describe("normalizeExtractedProblem", () => {
  const base = {
    content: "Giải hệ: \\[\\begin{cases} 3x + 2y = 6 \\ 2x - 2y = 14 \\end{cases}\\]",
    expectedAnswer: "x = 5; y = -1",
    referenceSolution: "Cộng hai phương trình.",
    commonMistakes: "Quên dấu.",
    hints: { 1: "a", 2: "b", 3: "c", 4: "d" },
  };

  it("hasSolution = false → xóa đáp án/lời giải, giữ content/gợi ý", () => {
    const out = normalizeExtractedProblem({ ...base, hasSolution: false });
    expect(out.expectedAnswer).toBe("");
    expect(out.referenceSolution).toBe("");
    expect(out.content).toContain("cases");
    expect(out.commonMistakes).toBe("Quên dấu.");
  });

  it("hasSolution = true mà đáp án rác → chỉ xóa đáp án", () => {
    const out = normalizeExtractedProblem({
      ...base,
      hasSolution: true,
      expectedAnswer: "Giá trị của x và y trong hệ phương trình trên.",
    });
    expect(out.expectedAnswer).toBe("");
    expect(out.referenceSolution).not.toBe("");
  });

  it("chuẩn hóa LaTeX trong content", () => {
    const out = normalizeExtractedProblem({ ...base, hasSolution: false });
    expect(out.content).toContain("$$");
    expect(out.content).not.toContain("\\[");
    expect(out.content).toContain("6 \\\\ 2x");
  });

  it("hasSolution thiếu (không phải false) → giữ lời giải, vẫn dọn rác", () => {
    const out = normalizeExtractedProblem(base);
    expect(out.referenceSolution).toBe("Cộng hai phương trình.");
    expect(out.expectedAnswer).toBe("x = 5; y = -1");
  });
});
