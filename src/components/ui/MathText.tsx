import "katex/dist/katex.min.css";

import katex from "katex";


function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const MATH_SPLIT_REGEX =
  /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$[^$\n]+?\$)/g;

export interface MathSegment {
  type: "text" | "math";
  content: string;
  display: boolean;
}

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

export function renderMathText(text: string): string {
  if (!text) return "";

  return text
    .split(MATH_SPLIT_REGEX)
    .map((segment) => {
      if (!segment) return "";

      if (segment.startsWith("$$") && segment.endsWith("$$")) {
        return renderKatex(segment.slice(2, -2).trim(), true);
      }

      if (segment.startsWith("\\[") && segment.endsWith("\\]")) {
        return renderKatex(segment.slice(2, -2).trim(), true);
      }

      if (segment.startsWith("\\(") && segment.endsWith("\\)")) {
        return renderKatex(segment.slice(2, -2).trim(), false);
      }

      if (segment.startsWith("$") && segment.endsWith("$") && segment.length > 2) {
        return renderKatex(segment.slice(1, -1).trim(), false);
      }

      return renderPlainSegment(segment);
    })
    .join("");
}

function renderPlainSegment(segment: string): string {
  const token =
    /\\begin\{[a-z]+\}[\s\S]*?\\end\{[a-z]+\}|\S*\\[a-zA-Z]+\S*|\S*\\[\\[\]{}$]\S*/g;
  let html = "";
  let lastIndex = 0;

  for (const match of segment.matchAll(token)) {
    const t = match[0];
    const start = match.index ?? 0;
    html += escapeHtml(segment.slice(lastIndex, start));
    html += renderKatex(t, false);
    lastIndex = start + t.length;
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
    return `<code>${escapeHtml(latex)}</code>`;
  }
}

interface MathTextProps {
  text: string;
  className?: string;
}

export default function MathText({ text, className }: MathTextProps) {
  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: renderMathText(text) }}
    />
  );
}
