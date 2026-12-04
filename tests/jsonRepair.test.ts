import { describe, expect, it } from "vitest";

import { partialJsonString, repairFormFeeds } from "@/lib/ai/jsonRepair";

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

describe("partialJsonString — đọc chuỗi JSON còn dở khi stream", () => {
  const full = JSON.stringify({
    expectedAnswer: "x = 5",
    referenceSolution: 'Dòng 1: $\\frac{1}{2}$\nDòng 2: "x" é',
  });

  it("chuỗi đã đóng → giá trị đầy đủ", () => {
    expect(partialJsonString(full, "expectedAnswer")).toBe("x = 5");
    expect(partialJsonString(full, "referenceSolution")).toBe(
      'Dòng 1: $\\frac{1}{2}$\nDòng 2: "x" é',
    );
  });

  it("cắt giữa chừng, kể cả giữa escape → phần đọc được, không lỗi", () => {
    for (let end = 0; end <= full.length; end++) {
      const text = full.slice(0, end);
      const value = partialJsonString(text, "referenceSolution");
      expect('Dòng 1: $\\frac{1}{2}$\nDòng 2: "x" é'.startsWith(value)).toBe(
        true,
      );
    }
  });

  it("chưa tới khoá → chuỗi rỗng", () => {
    expect(
      partialJsonString('{"expectedAnswer": "x', "referenceSolution"),
    ).toBe("");
  });

  it("model gõ \\f một backslash → khôi phục \\frac", () => {
    expect(
      partialJsonString(
        '{"referenceSolution": "\\frac{1}{2',
        "referenceSolution",
      ),
    ).toBe("\\frac{1}{2");
  });
});
