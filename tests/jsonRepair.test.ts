import { describe, expect, it } from "vitest";

import { repairFormFeeds } from "@/lib/ai/jsonRepair";

describe("repairFormFeeds", () => {
  it("thay form-feed thành backslash trong chuỗi", () => {
    expect(repairFormFeeds("\u000crac{15}{3}")).toBe("\\frac{15}{3}");
  });

  it("sửa đệ quy trong object và mảng, giữ nguyên giá trị khác", () => {
    const input = {
      referenceSolution: "x = \u000crac{15}{3}",
      hints: { 1: "Dùng \u000crac", 2: "bình thường\ttab" },
      list: ["a\u000cb", 42, null],
      keep: "không đụng \\frac{1}{2}",
    };
    expect(repairFormFeeds(input)).toEqual({
      referenceSolution: "x = \\frac{15}{3}",
      hints: { 1: "Dùng \\frac", 2: "bình thường\ttab" },
      list: ["a\\fb", 42, null],
      keep: "không đụng \\frac{1}{2}",
    });
  });
});
