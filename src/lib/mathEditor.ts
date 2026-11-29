/**
 * Xử lý nội dung của trình soạn thảo toán: chuyển đổi giữa
 * "văn bản + công thức $...$" và danh sách khối soạn thảo.
 *
 * Module thuần (không React) để kiểm thử được bằng Vitest.
 */

export type EditorBlock =
  | { id: string; type: "text"; content: string }
  | { id: string; type: "math"; latex: string };

let counter = 0;

/** ID tạm thời ổn định cho các khối soạn thảo phía trình duyệt. */
export function nextBlockId(): string {
  counter += 1;
  return `eb-${counter}`;
}

/** Tách giá trị văn bản (có $...$) thành các khối soạn thảo. */
export function parseBlocks(value: string): EditorBlock[] {
  // Import trễ để tránh phụ thuộc vòng (splitMathSegments là module UI thuần).
  const segments = splitSegments(value);
  const blocks: EditorBlock[] = [];

  for (const segment of segments) {
    if (segment.type === "math") {
      blocks.push({ id: nextBlockId(), type: "math", latex: segment.content });
    } else if (segment.content.length > 0) {
      blocks.push({ id: nextBlockId(), type: "text", content: segment.content });
    }
  }

  if (blocks.length === 0) {
    blocks.push({ id: nextBlockId(), type: "text", content: "" });
  }
  return blocks;
}

/** Ghép các khối soạn thảo thành giá trị văn bản ($...$ cho công thức). */
export function serializeBlocks(blocks: EditorBlock[]): string {
  return blocks
    .map((block) => (block.type === "math" ? `$${block.latex}$` : block.content))
    .join("\n");
}

interface Segment {
  type: "text" | "math";
  content: string;
}

/** Tách văn bản thành đoạn văn bản / công thức (hỗ trợ đầy đủ dấu bọc). */
function splitSegments(text: string): Segment[] {
  if (!text) return [];
  const regex = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$[^$\n]+?\$)/g;

  return text.split(regex).flatMap((segment): Segment[] => {
    if (!segment) return [];
    if (segment.startsWith("$$") && segment.endsWith("$$")) {
      return [{ type: "math", content: segment.slice(2, -2).trim() }];
    }
    if (segment.startsWith("\\[") && segment.endsWith("\\]")) {
      return [{ type: "math", content: segment.slice(2, -2).trim() }];
    }
    if (segment.startsWith("\\(") && segment.endsWith("\\)")) {
      return [{ type: "math", content: segment.slice(2, -2).trim() }];
    }
    if (segment.startsWith("$") && segment.endsWith("$") && segment.length > 2) {
      return [{ type: "math", content: segment.slice(1, -1).trim() }];
    }
    return [{ type: "text", content: segment }];
  });
}
