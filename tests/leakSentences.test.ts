import { describe, expect, it } from "vitest";

import { dropLeakingSentences } from "@/lib/ai/leakGuard";
import { makeFeedback } from "./helpers/feedback";

const secret = {
  expectedAnswer: "x = 5",
  referenceSolution: "3x = 15\nx = 15 : 3\nx = 5",
  problem: "Giải phương trình: 3x + 5 = 20",
  studentWork: ["3x = 15", "x = 15 - 3", "x = 12"],
};

describe("dropLeakingSentences — cắt câu nêu phép tính/đáp số đúng", () => {
  it("bỏ câu viết phép đúng, giữ câu còn lại và xuống dòng", () => {
    const result = dropLeakingSentences(
      makeFeedback({
        stepStatus: "INCORRECT",
        explanation:
          "PHẦN ĐÚNG: Dòng 1 đúng.\nPHẦN SAI: Em viết x = 15 - 3. Thực tế phải là x = 15 : 3.\nNGUYÊN NHÂN: Em nhầm chia với trừ.",
        nextHint: "Hãy chia 15 cho 3 để tìm x = 5.",
      }),
      secret,
    );
    expect(result.explanation).toBe(
      "PHẦN ĐÚNG: Dòng 1 đúng.\nPHẦN SAI: Em viết x = 15 - 3.\nNGUYÊN NHÂN: Em nhầm chia với trừ.",
    );
    expect(result.nextHint).toBeNull();
  });

  it("comment lộ hết → câu thay thế, không rỗng", () => {
    const result = dropLeakingSentences(
      makeFeedback({ stepStatus: "INCORRECT", comment: "Đáp số là x = 5." }),
      secret,
    );
    expect(result.comment.length).toBeGreaterThan(0);
    expect(result.comment).not.toMatch(/5/);
  });

  it("bài đúng → không đụng tới", () => {
    const input = makeFeedback({ stepStatus: "CORRECT", comment: "Em tìm được x = 5, đúng rồi!" });
    expect(dropLeakingSentences(input, secret)).toBe(input);
  });

  it("không có câu lộ → giữ nguyên văn bản", () => {
    const input = makeFeedback({
      stepStatus: "INCORRECT",
      explanation: "PHẦN SAI: Dòng 2 nhầm phép.\nNGUYÊN NHÂN: Em đổi phép chia thành trừ.",
    });
    expect(dropLeakingSentences(input, secret).explanation).toBe(input.explanation);
  });
});
