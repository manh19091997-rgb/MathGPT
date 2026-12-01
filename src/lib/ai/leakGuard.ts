import type { TutorFeedback } from "@/lib/ai/feedback";
import { hasNum, hasSignedNum, numsIn, signedNumsIn } from "@/lib/ai/leak";

const EXPR_PATTERN =
  /([A-Za-z0-9]+(?:\s*[+\-*/^]\s*[A-Za-z0-9.]+)*)\s*=\s*(-?[A-Za-z0-9]+(?:\.[A-Za-z0-9]+)*)/g;

const FRAC_PATTERN =
  /\\(?:d|t)?frac\{(-?\d+(?:\.\d+)?)\}\{(-?\d+(?:\.\d+)?)\}/g;

const PLACEHOLDER = "em hãy tự kiểm tra lại phép tính đó";
const CUT = "…";

const FRAME_PATTERN =
  /(?:giá trị|đáp số|kết quả)[^.,;\n]{0,25}?(?:phải là|đúng là|chuẩn là)\s*…/gi;

export function stripAnswerLeak(
  feedback: TutorFeedback,
  allowed: string,
  secrets?: { expectedAnswer: string; studentLines: string },
): TutorFeedback {
  const norm = (value: string) => value.replace(/\s+/g, "").toLowerCase();
  const allow = norm(allowed);
  const secretNums = secrets
    ? [
        ...new Set(numsIn(secrets.expectedAnswer)),
      ].filter((n) => !hasNum(secrets.studentLines, n))
    : [];
  const signedSecrets = secrets
    ? [
        ...new Set(signedNumsIn(secrets.expectedAnswer)),
      ].filter((n) => !hasSignedNum(secrets.studentLines, n))
    : [];

  const cleanStr = (text: string): string => {
    let out = text.replace(EXPR_PATTERN, (match) =>
      allow.includes(norm(match)) ? match : PLACEHOLDER,
    );
    for (const n of signedSecrets) {
      out = out.replace(
        new RegExp(`(?<![\\d.])${n.replace(/\./g, "\\.")}(?!\\d|\\.(?=\\d))`, "g"),
        CUT,
      );
    }
    if (secretNums.length > 0) {
      out = out.replace(
        FRAC_PATTERN,
        (match, a: string, b: string) =>
          secretNums.includes(String(+(Number(a) / Number(b)).toFixed(4)))
            ? CUT
            : match,
      );
      for (const n of secretNums) {
        out = out.replace(
          new RegExp(`(?<!\\d)${n.replace(/\./g, "\\.")}(?!\\d)`, "g"),
          CUT,
        );
      }
    }
    out = out.replace(FRAME_PATTERN, PLACEHOLDER);
    return out;
  };
  const clean = (text: string | null): string | null =>
    text === null ? null : cleanStr(text);

  return {
    ...feedback,
    comment: cleanStr(feedback.comment),
    explanation: clean(feedback.explanation),
    guidingQuestion: clean(feedback.guidingQuestion),
    errorLocation: clean(feedback.errorLocation),
    nextHint: clean(feedback.nextHint),
  };
}
