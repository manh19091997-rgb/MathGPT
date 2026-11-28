import "katex/dist/katex.min.css";

import katex from "katex";

/**
 * Hiển thị văn bản có đan xen công thức toán học (KaTeX).
 *
 * Quy ước nhập liệu (áp dụng cho cả giáo viên và học sinh):
 * - Viết công thức trong một dòng giữa hai dấu $...$
 *   ví dụ: Phương trình $3x + 5 = 20$ có nghiệm $x = 5$.
 * - Viết công thức riêng một dòng (block) giữa $$...$$
 *   hoặc \[...\] (hỗ trợ cả hệ phương trình \begin{cases}).
 *
 * An toàn: phần văn bản thường được escape HTML — chỉ nội dung
 * bên trong $...$ được đưa vào KaTeX (KaTeX không thực thi mã).
 */

/** Escape ký tự HTML nguy hiểm trong văn bản thường. */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Tách văn bản thành các đoạn văn bản thường và công thức. */
const MATH_SPLIT_REGEX =
  /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$[^$\n]+?\$)/g;

/** Biến đổi văn bản (có $...$) thành HTML hiển thị. */
export function renderMathText(text: string): string {
  if (!text) return "";

  return text
    .split(MATH_SPLIT_REGEX)
    .map((segment) => {
      if (!segment) return "";

      // Công thức block $$...$$
      if (segment.startsWith("$$") && segment.endsWith("$$")) {
        return renderKatex(segment.slice(2, -2).trim(), true);
      }

      // Công thức block \[...\]
      if (segment.startsWith("\\[") && segment.endsWith("\\]")) {
        return renderKatex(segment.slice(2, -2).trim(), true);
      }

      // Công thức inline \(...\)
      if (segment.startsWith("\\(") && segment.endsWith("\\)")) {
        return renderKatex(segment.slice(2, -2).trim(), false);
      }

      // Công thức inline $...$
      if (segment.startsWith("$") && segment.endsWith("$") && segment.length > 2) {
        return renderKatex(segment.slice(1, -1).trim(), false);
      }

      // Văn bản thường (xuống dòng thành <br/> cho dễ đọc).
      return escapeHtml(segment).replace(/\r?\n/g, "<br/>");
    })
    .join("");
}

function renderKatex(latex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(latex, {
      displayMode,
      throwOnError: false,
      trust: false,
      strict: false,
    });
  } catch {
    // Nếu công thức lỗi — hiển thị thô thay vì vỡ giao diện.
    return `<code>${escapeHtml(latex)}</code>`;
  }
}

interface MathTextProps {
  /** Văn bản có thể chứa công thức $...$ hoặc $$...$$. */
  text: string;
  /** Lớp CSS cho vùng chứa. */
  className?: string;
}

/**
 * Thành phần hiển thị văn bản + công thức toán học.
 * Dùng được trong cả Server Component và Client Component.
 */
export default function MathText({ text, className }: MathTextProps) {
  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: renderMathText(text) }}
    />
  );
}
