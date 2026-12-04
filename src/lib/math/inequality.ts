import {
  parseLinear,
  rDiv,
  rEqual,
  rSub,
  rToNumber,
  type LinearExpr,
  type Rational,
} from "@/lib/math/parser";

type Relation = ">" | "<" | "≥" | "≤";

interface Inequality {
  diff: LinearExpr;
  relation: Relation;
  text: string;
}

const INEQUALITY =
  /([0-9a-z+\-*/:().,\s]+?)\s*(>=|<=|≥|≤|>|<|\\geq?|\\leq?|\\gt|\\lt)\s*([0-9a-z+\-*/:().,\s]+)/i;

const RELATION: Record<string, Relation> = {
  ">": ">",
  "<": "<",
  "≥": "≥",
  "≤": "≤",
  ">=": "≥",
  "<=": "≤",
  "\\ge": "≥",
  "\\geq": "≥",
  "\\le": "≤",
  "\\leq": "≤",
  "\\gt": ">",
  "\\lt": "<",
};

const FLIPPED: Record<Relation, Relation> = {
  ">": "<",
  "<": ">",
  "≥": "≤",
  "≤": "≥",
};

function parseTail(text: string): LinearExpr | null {
  const words = text.trim().split(/(?<=[\s:])/);
  for (let i = 0; i < words.length; i++) {
    const parsed = parseLinear(words.slice(i).join("").trim());
    if (parsed) return parsed;
  }
  return null;
}

function parseHead(text: string): LinearExpr | null {
  const words = text.trim().split(/(?=[\s,])/);
  for (let i = words.length; i > 0; i--) {
    const parsed = parseLinear(words.slice(0, i).join("").trim());
    if (parsed) return parsed;
  }
  return null;
}

function parseInequality(text: string): Inequality | null {
  const match = text.replace(/\$/g, "").match(INEQUALITY);
  if (!match) return null;
  const left = parseTail(match[1]);
  const right = parseHead(match[3]);
  const relation = RELATION[match[2].toLowerCase()];
  if (!left || !right || !relation) return null;
  const diff = { a: rSub(left.a, right.a), b: rSub(left.b, right.b) };
  if (rToNumber(diff.a) === 0) return null;
  return { diff, relation, text: match[0].trim() };
}

type Mismatch = "terms" | "direction" | null;

function mismatch(a: Inequality, b: Inequality): Mismatch {
  const k: Rational = rDiv(b.diff.a, a.diff.a);
  if (!rEqual(rDiv(b.diff.b, k), a.diff.b)) return "terms";
  const expected = rToNumber(k) > 0 ? a.relation : FLIPPED[a.relation];
  return b.relation === expected ? null : "direction";
}

const MISMATCH_HINT: Record<Exclude<Mismatch, null>, string> = {
  terms:
    "lỗi ở số hạng (chuyển vế quên đổi dấu số hạng hoặc tính sai) — chiều bất phương trình KHÔNG phải vấn đề, đừng nhắc tới đổi chiều",
  direction:
    "lỗi ở chiều bất phương trình (nhân/chia hai vế cho số âm phải đổi chiều, cho số dương thì giữ chiều)",
};

export function inequalityNotes(
  lines: readonly string[],
  questionText: string,
): string[] {
  let previous = parseInequality(questionText);
  if (!previous) return [];
  const notes: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const current = parseInequality(lines[i]);
    if (!current) continue;
    const problem = mismatch(previous, current);
    if (!problem) {
      notes.push(
        `Dòng ${i + 1}: ĐÚNG — tương đương với bất phương trình trước.`,
      );
      previous = current;
    } else {
      notes.push(
        `Dòng ${i + 1}: SAI — "${current.text}" không tương đương với "${previous.text}" — ${MISMATCH_HINT[problem]}. Chỉ ra lỗi ở dòng này, không nêu kết quả đúng.`,
      );
      break;
    }
  }
  return notes;
}
