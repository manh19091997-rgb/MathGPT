
export interface ExtractedSolutionFields {
  expectedAnswer: string;
  referenceSolution: string;
}

export interface ExtractedImageResult extends ExtractedSolutionFields {
  hasSolution?: boolean;
  content?: string;
}

const LEGIT_WORD_ANSWER =
  /vô nghiệm|vô số nghiệm|chứng minh|đẳng thức|đúng|sai|nguyên|chẵn|lẻ|làm tròn|nhỏ nhất|lớn nhất|thấp nhất|cao nhất|điều kiện/i;

export function isJunkAnswer(answer: string): boolean {
  const trimmed = answer.trim();
  if (trimmed.length <= 15) return false;
  if (/\d/.test(trimmed)) return false;
  if (/[=<>]/.test(trimmed)) return false;
  if (LEGIT_WORD_ANSWER.test(trimmed)) return false;
  return true;
}

export function fixCasesLineBreaks(text: string): string {
  if (!text.includes("\\begin{cases}")) return text;
  return text.replace(
    /\\begin\{cases\}[\s\S]*?\\end\{cases\}/g,
    (block) => block.replace(/(?<!\\)\\(\s)/g, "\\\\$1"),
  );
}

export function normalizeDelimiters(text: string): string {
  return text.replace(
    /\\\[([\s\S]+?)\\\]/g,
    (_, inner: string) => `$$${inner.trim()}$$`,
  );
}

function normalizeLatex(text: string): string {
  return normalizeDelimiters(fixCasesLineBreaks(text));
}

export function normalizeExtractedProblem<T extends ExtractedImageResult>(
  result: T,
): T {
  const fields: ExtractedSolutionFields = {
    expectedAnswer: result.expectedAnswer,
    referenceSolution: result.referenceSolution,
  };

  if (result.hasSolution === false) {
    fields.expectedAnswer = "";
    fields.referenceSolution = "";
  } else if (isJunkAnswer(fields.expectedAnswer)) {
    fields.expectedAnswer = "";
  }

  fields.expectedAnswer = normalizeLatex(fields.expectedAnswer);
  fields.referenceSolution = normalizeLatex(fields.referenceSolution);

  const out = { ...result, ...fields };
  if (typeof out.content === "string") {
    out.content = normalizeLatex(out.content);
  }
  return out;
}
