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

/** Một đoạn văn bản hoặc công thức đã tách. */
export interface MathSegment {
  type: "text" | "math";
  /** Nội dung (đã bỏ dấu bọc ngoài với đoạn công thức). */
  content: string;
  /** Công thức hiển thị theo dòng (block). */
  display: boolean;
}

/** Tách văn bản thành danh sách đoạn văn bản / công thức. */
export function splitMathSegments(text: string): MathSegment[] {
  if (!text) return [];
  return text.split(MATH_SPLIT_REGEX).flatMap((segment): MathSegment[] => {
    if (!segment) return [];
    if (segment.startsWith("$$") && segment.endsWith("$$")) {
      return [{ type: "math" as const, content: segment.slice(2, -2).trim(), display: true }];
    }
    if (segment.startsWith("\\[") && segment.endsWith("\\]")) {
      return [{ type: "math" as const, content: segment.slice(2, -2).trim(), display: true }];
    }
    if (segment.startsWith("\\(") && segment.endsWith("\\)")) {
      return [{ type: "math" as const, content: segment.slice(2, -2).trim(), display: false }];
    }
    if (segment.startsWith("$") && segment.endsWith("$") && segment.length > 2) {
      return [{ type: "math" as const, content: segment.slice(1, -1).trim(), display: false }];
    }
    return [{ type: "text" as const, content: segment, display: false }];
  });
}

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

      // Văn bản thường — nhưng vẫn nhận diện đoạn có LỆNH LaTeX
      // (ví dụ gõ thiếu $...$: \frac{1}{2}, \angle, \begin{cases}...)
      return renderPlainSegment(segment);
    })
    .join("");
}

/**
 * Văn bản thường có thể lẫn đoạn LaTeX chưa bọc $...$ —
 * tự tách các "dòng toán" (có lệnh LaTeX) và hiển thị như công thức.
 */
function renderPlainSegment(segment: string): string {
  // Dòng toán: các ký tự toán học ASCII + ký tự LaTeX + khoảng trắng.
  // Chữ tiếng Việt có dấu (ữ, ế...) không thuộc bảng này nên tự tách đoạn.
  const mathRun = /[A-Za-z0-9\\{}^_()[\].,=+\-*/:;<>|~\s]+/g;
  let html = "";
  let lastIndex = 0;

  for (const match of segment.matchAll(mathRun)) {
    const run = match[0];
    const runStart = match.index ?? 0;
    // Chỉ coi là công thức khi có lệnh LaTeX (\frac, \angle, \begin...).
    if (/\\[a-zA-Z]+/.test(run) || /\\[\\[\]{}$]/.test(run)) {
      html += escapeHtml(segment.slice(lastIndex, runStart));
      html += renderKatex(run.trim(), false);
      lastIndex = runStart + run.length;
    }
  }

  html += escapeHtml(segment.slice(lastIndex));
  return html.replace(/\r?\n/g, "<br/>");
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
