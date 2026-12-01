
export type EditorBlock =
  | { id: string; type: "text"; content: string }
  | { id: string; type: "math"; latex: string };

let counter = 0;

export function nextBlockId(): string {
  counter += 1;
  return `eb-${counter}`;
}

export function parseBlocks(value: string): EditorBlock[] {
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

export function serializeBlocks(blocks: EditorBlock[]): string {
  return blocks
    .map((block) => (block.type === "math" ? `$${block.latex}$` : block.content))
    .join("\n");
}

interface Segment {
  type: "text" | "math";
  content: string;
}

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
