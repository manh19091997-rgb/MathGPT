import { fixCasesLineBreaks } from "@/lib/ai/extractNormalize";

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

export const MATH_SPLIT_REGEX =
  /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$[^$\n]+?\$)/g;

export const EDITOR_VALUE_LIMIT = 8000;

export function clampEditorValue(value: string): string {
  return value.length > EDITOR_VALUE_LIMIT
    ? value.slice(0, EDITOR_VALUE_LIMIT)
    : value;
}

interface Segment {
  type: "text" | "math";
  content: string;
  display: boolean;
}

function splitSegments(text: string): Segment[] {
  if (!text) return [];

  return text.split(MATH_SPLIT_REGEX).flatMap((segment): Segment[] => {
    if (!segment) return [];
    if (segment.startsWith("$$") && segment.endsWith("$$")) {
      return [{ type: "math", content: segment.slice(2, -2).trim(), display: true }];
    }
    if (segment.startsWith("\\[") && segment.endsWith("\\]")) {
      return [{ type: "math", content: segment.slice(2, -2).trim(), display: true }];
    }
    if (segment.startsWith("\\(") && segment.endsWith("\\)")) {
      return [{ type: "math", content: segment.slice(2, -2).trim(), display: false }];
    }
    if (segment.startsWith("$") && segment.endsWith("$") && segment.length > 2) {
      return [{ type: "math", content: segment.slice(1, -1).trim(), display: false }];
    }
    return [{ type: "text", content: segment, display: false }];
  });
}

export interface EditorSeg {
  type: "text" | "math";
  content: string;
  display: boolean;
}

export function parseToSegments(value: string): EditorSeg[] {
  return splitSegments(fixCasesLineBreaks(value));
}

export function serializeSegments(segments: EditorSeg[]): string {
  return segments
    .map((segment) =>
      segment.type === "math"
        ? segment.display
          ? `$$${segment.content}$$`
          : `$${segment.content}$`
        : segment.content,
    )
    .join("");
}
