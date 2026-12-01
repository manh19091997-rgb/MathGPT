import { describe, expect, it } from "vitest";

import { checkExtracted } from "@/lib/ai/extractCheck";

const base = {
  content: "Giải hệ: $$\\begin{cases} 3x + 2y = 6 \\\\ 2x - 2y = 14 \\end{cases}$$",
  expectedAnswer: "",
  referenceSolution: "",
};

describe("checkExtracted", () => {
  it("đề chuẩn → không lỗi", () => {
    expect(checkExtracted(base)).toEqual([]);
  });

  it("bắt đề rỗng", () => {
    expect(checkExtracted({ ...base, content: "  " })).toContain(
      "Đề đang rỗng.",
    );
  });

  it("bắt lẫn lời giải vào đề", () => {
    const r = checkExtracted({
      ...base,
      content: "Giải hệ phương trình.\nLời giải: cộng hai phương trình.",
    });
    expect(r.some((x) => x.includes("lẫn chữ"))).toBe(true);
  });

  it("bắt dấu $ lẻ", () => {
    const r = checkExtracted({ ...base, content: "Tính $3x + 5 = 20" });
    expect(r.some((x) => x.includes("dấu $"))).toBe(true);
  });

  it("bắt hệ cases thiếu \\\\ giữa các hàng", () => {
    const r = checkExtracted({
      ...base,
      content: "Hệ: $$\\begin{cases} 3x + 2y = 6 \\ 2x - 2y = 14 \\end{cases}$$",
    });
    expect(r.some((x) => x.includes("thiếu"))).toBe(true);
  });

  it("bắt \\begin/\\end không khớp", () => {
    const r = checkExtracted({ ...base, content: "Xem $$\\begin{cases} x = 1$$" });
    expect(r.some((x) => x.includes("không khớp"))).toBe(true);
  });

  it("tab trong OCR không chặn trích xuất", () => {
    const r = checkExtracted({ ...base, content: "Tính x\t= 1" });
    expect(r).toEqual([]);
  });

  it("bắt ký tự điều khiển lạ", () => {
    const r = checkExtracted({ ...base, content: "Tính x\x07= 1" });
    expect(r.some((x) => x.includes("điều khiển"))).toBe(true);
  });

  it("bắt công thức KaTeX vỡ", () => {
    const r = checkExtracted({ ...base, content: "Tính $\\frac{1}{2$" });
    expect(r.some((x) => x.includes("không dựng được"))).toBe(true);
  });
});
