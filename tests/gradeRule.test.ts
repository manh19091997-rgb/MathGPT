import { describe, expect, it } from "vitest";

import { lowerGradeRule } from "@/lib/ai/gradeRule";

describe("lowerGradeRule", () => {
  it("giữ nguyên prompt khối 9 và khi không rõ khối", () => {
    expect(lowerGradeRule(9)).toBe("");
    expect(lowerGradeRule(undefined)).toBe("");
  });

  it("giới hạn kiến thức cho khối 6-8", () => {
    for (const grade of [6, 7, 8]) {
      expect(lowerGradeRule(grade)).toContain(`đến hết lớp ${grade}`);
    }
  });
});
