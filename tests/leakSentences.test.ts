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

describe("dropLeakingSentences — phép tính viết bằng chữ", () => {
  const rounded = {
    expectedAnswer: "x = 0,33",
    referenceSolution: "",
    problem: "Một thanh gỗ dài 1 mét được cưa thành ba đoạn bằng nhau.",
    studentWork: ["x = 0,5"],
  };

  it.each([
    "Hãy tính 1 chia 3 rồi ghi thêm đơn vị.",
    "Em lấy 1 chia cho 3 nhé.",
    "Em thử chia 1 cho 3 xem.",
    "Hãy tính 1 : 3 nhé.",
  ])("cắt câu: %s", (nextHint) => {
    const result = dropLeakingSentences(
      makeFeedback({ stepStatus: "INCORRECT", nextHint }),
      rounded,
    );
    expect(result.nextHint).toBeNull();
  });

  it("giữ câu không ra đáp án", () => {
    const nextHint = "Một thanh chia thành 3 đoạn thì em làm phép tính gì?";
    const result = dropLeakingSentences(
      makeFeedback({ stepStatus: "INCORRECT", nextHint }),
      rounded,
    );
    expect(result.nextHint).toBe(nextHint);
  });
});
