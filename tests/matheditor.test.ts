import { describe, expect, it } from "vitest";

import { parseBlocks, serializeBlocks } from "@/lib/mathEditor";

/**
 * Kiểm thử xử lý nội dung trình soạn thảo toán:
 * chuyển đổi hai chiều giữa văn bản + $...$ và các khối soạn thảo.
 */

describe("Trình soạn thảo toán — xử lý nội dung", () => {
  it("văn bản tiếng Việt xen kẽ công thức → đủ các khối, không mất chữ", () => {
    const value = "Cho phương trình $\\frac{x+1}{2} + \\frac{x-3}{4} = 5$ Tìm giá trị của x.";
    const blocks = parseBlocks(value);
    expect(blocks.length).toBe(3);
    expect(blocks[0].type).toBe("text");
    expect(blocks[1].type).toBe("math");
    expect(blocks[2].type).toBe("text");
    // Không mất nội dung khi chuyển đổi
    const roundTrip = serializeBlocks(blocks);
    expect(roundTrip).toContain("\\frac{x+1}{2}");
    expect(roundTrip).toContain("Tìm giá trị của x.");
    expect(roundTrip).toContain("Cho phương trình");
  });

  it("NHIỀU công thức độc lập trong một câu hỏi — không mất công thức nào", () => {
    const value = "Xét $a^2$ và $\\sqrt{b}$ và $\\pi \\approx 3{,}14$.";
    const blocks = parseBlocks(value);
    const mathBlocks = blocks.filter((b) => b.type === "math");
    expect(mathBlocks.length).toBe(3);
    const roundTrip = serializeBlocks(blocks);
    expect(roundTrip).toContain("a^2");
    expect(roundTrip).toContain("\\sqrt{b}");
    expect(roundTrip).toContain("\\pi");
  });

  it("phân số lồng nhau được GIỮ NGUYÊN (không tự bẻ cong)", () => {
    const nested = "\\frac{\\frac{1}{2}}{\\frac{3}{4}}";
    const blocks = parseBlocks(`Tính $${nested}$ nhé`);
    const math = blocks.find((b) => b.type === "math");
    expect(math && math.type === "math" ? math.latex : "").toBe(nested);
  });

  it("hệ phương trình \\[...\\] và $$...$$ đều được nhận diện", () => {
    const value =
      "Bài 1: \\[\\begin{cases} x + 4y = 6 \\\\ x + 3y = 5 \\end{cases}\\]\nBài 2: $$x^2 = 9$$";
    const blocks = parseBlocks(value);
    const mathBlocks = blocks.filter((b) => b.type === "math");
    expect(mathBlocks.length).toBe(2);
  });

  it("nội dung rỗng → một khối văn bản rỗng (không lỗi)", () => {
    const blocks = parseBlocks("");
    expect(blocks.length).toBe(1);
    expect(blocks[0].type).toBe("text");
  });

  it("round-trip nhiều lần không làm thay đổi dữ liệu", () => {
    const value = "Giải $x + 1 = 2$ và $\\sqrt{4} = 2$ xong";
    let current = value;
    for (let i = 0; i < 3; i += 1) {
      current = serializeBlocks(parseBlocks(current));
    }
    expect(current).toContain("x + 1 = 2");
    expect(current).toContain("\\sqrt{4} = 2");
    expect(current).toContain("xong");
  });
});
