import { describe, expect, it } from "vitest";

import { isLongExpectedAnswer } from "@/lib/answerCheck";

describe("isLongExpectedAnswer", () => {
  it("đáp án ngắn là hợp lệ", () => {
    expect(isLongExpectedAnswer("x = 3; y = 1")).toBe(false);
    expect(isLongExpectedAnswer("vô nghiệm")).toBe(false);
    expect(isLongExpectedAnswer("a) x = 1\nb) x = 2\nc) x = 3")).toBe(false);
    expect(isLongExpectedAnswer("   ")).toBe(false);
  });

  it("đáp án dài hoặc nhiều dòng là cảnh báo", () => {
    expect(isLongExpectedAnswer("a".repeat(121))).toBe(true);
    expect(isLongExpectedAnswer("1\n2\n3\n4")).toBe(true);
  });
});
