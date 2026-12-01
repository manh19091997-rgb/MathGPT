import katex from "katex";


export interface CheckableProblem {
  content: string;
  expectedAnswer: string;
  referenceSolution: string;
}

const MATH = /\$\$([\s\S]+?)\$\$|\$([^$]+?)\$|\\\(([\s\S]+?)\\\)/g;

export function checkMathText(input: string): string[] {
  const content = input.replace(/\t/g, " ");
  const out: string[] = [];

  if (/[\f\b\v\x07]/.test(content)) {
    out.push("Có ký tự điều khiển lạ — thường do thiếu \\\\ trong LaTeX.");
  }

  if (
    (content.replace(/\\\$/g, "").replace(/\$\$/g, "").match(/\$/g) ?? [])
      .length % 2
  ) {
    out.push("Số dấu $ bị lẻ — công thức chưa đóng.");
  }

  for (const m of content.matchAll(MATH)) {
    const src = (m[1] ?? m[2] ?? m[3]).trim();
    try {
      katex.renderToString(src, { throwOnError: true, trust: false });
    } catch {
      out.push(`Công thức không dựng được: ${src.slice(0, 60)}`);
      continue;
    }
    for (const c of src.matchAll(/\\begin\{cases\}([\s\S]*?)\\end\{cases\}/g)) {
      if (!c[1].includes("\\\\") && (c[1].match(/=/g) ?? []).length >= 2) {
        out.push("Hệ phương trình thiếu dấu \\\\ ngăn giữa các hàng.");
      }
    }
  }

  const begins = [...content.matchAll(/\\begin\{([a-z]+)\}/g)].map(
    (m) => m[1],
  );
  const ends = [...content.matchAll(/\\end\{([a-z]+)\}/g)].map((m) => m[1]);
  begins.sort();
  ends.sort();
  if (
    begins.length !== ends.length ||
    begins.some((name, index) => name !== ends[index])
  ) {
    out.push("\\begin và \\end không khớp.");
  }

  return out;
}

export function checkExtracted(p: CheckableProblem): string[] {
  const out: string[] = [];
  const content = p.content;

  if (!content.trim()) out.push("Đề đang rỗng.");
  if (
    /(^|\n)\s*(lời giải|đáp số|đáp án|hướng dẫn)(\s*[:\-–—]|\s*$)/im.test(
      content,
    )
  ) {
    out.push('Đề còn lẫn chữ "lời giải" hoặc "đáp số" — chỉ để chữ đề bài trong content.');
  }

  out.push(...checkMathText(content));
  return [...new Set(out)];
}
