const CASE_LABEL =
  /\(\s*(c\s*\.\s*c\s*\.\s*c|c\s*\.\s*g\s*\.\s*c|g\s*\.\s*c\s*\.\s*g)\s*\)/i;
const START = /^\s*(?:xét|vì|ta có)\b/i;
const ANGLE = /(?:góc|∠|\\angle|\\widehat|\\hat)\s*\{?\s*[A-Z]{1,3}\s*\}?/g;
const ANGLE_EQUAL = new RegExp(`${ANGLE.source}\\s*=\\s*${ANGLE.source}`, "g");
const ANGLE_SHARED = new RegExp(`${ANGLE.source}\\s+chung`, "g");
const SIDE_EQUAL = /(?<![A-Za-z])[A-Z]{2}\s*=\s*[A-Z]{2}(?![A-Za-z])/g;
const SIDE_SHARED = /(?<![A-Za-z])[A-Z]{2}\s+(?:là\s+)?(?:cạnh\s+)?chung/g;

type CaseName = "c.c.c" | "c.g.c" | "g.c.g";

function caseFrom(sides: number, angles: number): CaseName | null {
  if (sides === 3 && angles === 0) return "c.c.c";
  if (sides === 2 && angles === 1) return "c.g.c";
  if (sides === 1 && angles === 2) return "g.c.g";
  return null;
}

function countElements(text: string): { sides: number; angles: number } {
  const angles =
    (text.match(ANGLE_EQUAL) ?? []).length +
    (text.match(ANGLE_SHARED) ?? []).length;
  const withoutAngles = text
    .replace(ANGLE_EQUAL, " ")
    .replace(ANGLE_SHARED, " ");
  const sides =
    (withoutAngles.match(SIDE_EQUAL) ?? []).length +
    (withoutAngles.match(SIDE_SHARED) ?? []).length;
  return { sides, angles };
}

export interface CongruenceMismatch {
  line: number;
  written: CaseName;
  expected: CaseName;
}

export function congruenceMismatch(
  lines: readonly string[],
): CongruenceMismatch | null {
  for (let i = 0; i < lines.length; i++) {
    const label = lines[i].match(CASE_LABEL)?.[1];
    if (!label) continue;
    const written = label.replace(/\s+/g, "").toLowerCase() as CaseName;
    let start = i;
    while (start > 0 && !START.test(lines[start])) start--;
    const before = lines
      .slice(start, i + 1)
      .join("\n")
      .replace(CASE_LABEL, "");
    const { sides, angles } = countElements(before);
    const expected = caseFrom(sides, angles);
    if (expected && expected !== written) {
      return { line: i + 1, written, expected };
    }
  }
  return null;
}

export function congruenceNote(lines: readonly string[]): string | null {
  const mismatch = congruenceMismatch(lines);
  if (!mismatch) return null;
  return `Dòng ${mismatch.line}: SAI — các yếu tố em nêu ứng với trường hợp ${mismatch.expected}, nhưng em ghi (${mismatch.written}). Chỉ ra lỗi ghi sai trường hợp, hỏi em đếm lại các yếu tố bằng nhau.`;
}
