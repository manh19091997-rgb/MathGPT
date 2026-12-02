import { describe, expect, it } from "vitest";

import { renderMathText } from "@/components/ui/MathText";

/**
 * Kiểm thử hiển thị công thức toán học (KaTeX) — Giai đoạn 8.
 * Quy ước: $...$ cho công thức trong dòng, $$...$$ cho block.
 */

describe("Hiển thị công thức toán học", () => {
  it("render công thức inline $...$ thành HTML KaTeX", () => {
    const html = renderMathText("Nghiệm $x = 5$ của phương trình");
    expect(html).toContain("katex");
    expect(html).toContain("Nghiệm");
    expect(html).toContain("của phương trình");
  });

  it("render công thức block $$...$$", () => {
    const html = renderMathText("$$3x + 5 = 20$$");
    expect(html).toContain("katex-display");
  });

  it("hỗ trợ phân số và căn thức", () => {
    const html = renderMathText("$\\frac{1}{2} + \\frac{1}{3} = \\frac{5}{6}$");
    expect(html).toContain("katex");
    const sqrt = renderMathText("$\\sqrt{9} = 3$");
    expect(sqrt).toContain("katex");
  });

  it("ESCAPE văn bản thường (không cho phép chèn HTML nguy hiểm)", () => {
    const html = renderMathText('<script>alert("x")</script>');
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("giữ nguyên văn bản khi không có công thức", () => {
    const html = renderMathText("Em làm đúng rồi\nTiếp tục nhé");
    expect(html).toContain("Em làm đúng rồi");
    expect(html).toContain("<br/>");
  });

  it("hỗ trợ \\[...\\] và \\(...\\) của LaTeX (hệ phương trình)", () => {
    const block = renderMathText("\\[\\begin{cases} x + 4y = 6 \\\\ x + 3y = 5 \\end{cases}\\]");
    expect(block).toContain("katex-display");
    const inline = renderMathText("\\(x = 2\\)");
    expect(inline).toContain("katex");
    // Văn bản thô không còn hiển thị trực tiếp ngoài KaTeX.
    expect(inline.indexOf("\\(")).toBe(-1);
  });

  it("sua form-feed (model gõ \\f trong JSON) thanh backslash", () => {
    // Dữ liệu hỏng thật: JSON.parse("\frac") thành form-feed + "rac{15}{3}".
    const broken = "Tiếp theo, chia cả hai vế cho 3: $\u000crac{15}{3}$";
    const html = renderMathText(broken);
    expect(html).toContain("katex");
    expect(html).not.toContain("\u000c");
    expect(html).toContain("mfrac");
    expect(html).not.toContain("#cc0000"); // không còn là mã lỗi KaTeX màu đỏ
  });

  it("TU HIEN THI cong thức gõ THIEU $...$ (nội dung cũ bị mã thô)", () => {
    // Chuỗi hỏng thật trong ảnh phản hồi của người dùng:
    const broken = "\\begin{cases} \\\\ \\end{cases}\\angle\\approx\\pi\\div\\frac{1}{2}";
    const html = renderMathText(broken);
    // Phải được render thành công thức (có KaTeX), không còn hiện mã thô.
    expect(html).toContain("katex");
    expect(html).not.toContain("&lt;"); // không bị escape thành văn bản
  });

  it("van giu nguyen van ban tieng Viet binh thuong", () => {
    const html = renderMathText("Em hãy giải hệ phương trình này nhé");
    expect(html).toContain("Em hãy giải hệ phương trình này nhé");
    expect(html).not.toContain("katex");
  });

  it("không vỡ giao diện khi công thức lỗi", () => {
    const html = renderMathText("$\\frac{1}{$");
    // Không throw — hiển thị dự phòng.
    expect(typeof html).toBe("string");
  });

  it("chữ thường SAU công thức gõ thiếu $ không bị nuốt vào KaTeX (nghiêng)", () => {
    // Cả run từng bị render thành KaTeX → chữ thường thành font math italic.
    const html = renderMathText("tinh 1 + 1 bang \\frac{1}{2} roi kiem ket qua");
    expect(html).toContain("roi kiem ket qua");
    expect(html).toContain("katex"); // \frac vẫn được render thành công thức
  });
});
