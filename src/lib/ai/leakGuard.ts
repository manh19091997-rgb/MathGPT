import type { TutorFeedback } from "@/lib/ai/feedback";
import {
  hasNum,
  hasSignedNum,
  leaks,
  leaksCalc,
  leaksIntermediate,
  maskLineRefs,
  numsIn,
  signedNumsIn,
  type SecretContext,
} from "@/lib/ai/leak";

const EXPR_PATTERN =
  /([A-Za-z0-9]+(?:\s*[+\-*/^]\s*[A-Za-z0-9.]+)*)\s*=\s*(-?[A-Za-z0-9]+(?:\.[A-Za-z0-9]+)*)/g;

const FRAC_PATTERN =
  /\\(?:d|t)?frac\{(-?\d+(?:\.\d+)?)\}\{(-?\d+(?:\.\d+)?)\}/g;

const SENTENCE_BREAK = /(?<=[.!?…])\s+/;

const LEAK_FALLBACK_COMMENT =
  "Bài làm của em còn chỗ chưa đúng — em xem lại từng bước nhé.";

const REWRITABLE_FIELDS = [
  "comment",
  "explanation",
  "guidingQuestion",
  "nextHint",
] as const;

interface AnswerSecrets {
  expectedAnswer: string;
  studentLines: string;
}

function leakFinder(
  feedback: TutorFeedback,
  allowed: string,
  secrets?: AnswerSecrets,
): (text: string) => string[] {
  const compact = (value: string) => value.replace(/\s+/g, "").toLowerCase();
  const allow = compact(allowed);
  const secretNums = secrets
    ? [...new Set(numsIn(secrets.expectedAnswer))].filter(
        (n) => !hasNum(secrets.studentLines, n),
      )
    : [];
  const signedSecrets = secrets
    ? [...new Set(signedNumsIn(secrets.expectedAnswer))].filter(
        (n) => !hasSignedNum(secrets.studentLines, n),
      )
    : [];
  const escape = (n: string) => n.replace(/\./g, "\\.");
  const restatesCorrectWork = (expression: string) =>
    feedback.stepStatus === "CORRECT" &&
    secrets !== undefined &&
    numsIn(expression).every((n) => hasNum(secrets.studentLines, n));

  return (text) => {
    const found: string[] = [];
    const prose = maskLineRefs(text);
    for (const [match] of text.matchAll(EXPR_PATTERN)) {
      if (!allow.includes(compact(match)) && !restatesCorrectWork(match)) {
        found.push(match);
      }
    }
    for (const n of signedSecrets) {
      if (new RegExp(`(?<![\\d.])${escape(n)}(?!\\d|\\.(?=\\d))`).test(prose)) {
        found.push(n);
      }
    }
    if (secretNums.length > 0) {
      for (const [match, a, b] of text.matchAll(FRAC_PATTERN)) {
        if (secretNums.includes(String(+(Number(a) / Number(b)).toFixed(4)))) {
          found.push(match);
        }
      }
      for (const n of secretNums) {
        if (new RegExp(`(?<!\\d)${escape(n)}(?!\\d)`).test(prose)) found.push(n);
      }
    }
    return found;
  };
}

function keepSentences(
  text: string,
  isBad: (sentence: string) => boolean,
): string | null {
  const lines = text
    .split("\n")
    .map((line) =>
      line
        .split(SENTENCE_BREAK)
        .filter((sentence) => !isBad(sentence))
        .join(" ")
        .trim(),
    )
    .filter(Boolean);
  return lines.length ? lines.join("\n") : null;
}

export function leakFragments(
  feedback: TutorFeedback,
  allowed: string,
  secrets?: AnswerSecrets,
): string[] {
  const find = leakFinder(feedback, allowed, secrets);
  return [
    ...new Set(
      REWRITABLE_FIELDS.flatMap((field) => {
        const text = feedback[field];
        return text ? find(text) : [];
      }),
    ),
  ];
}

export function stripAnswerLeak(
  feedback: TutorFeedback,
  allowed: string,
  secrets?: AnswerSecrets,
): TutorFeedback {
  const find = leakFinder(feedback, allowed, secrets);
  const keep = (text: string | null): string | null =>
    text === null ? null : keepSentences(text, (s) => find(s).length > 0);

  return {
    ...feedback,
    comment: keep(feedback.comment) ?? LEAK_FALLBACK_COMMENT,
    explanation: keep(feedback.explanation),
    guidingQuestion: keep(feedback.guidingQuestion),
    errorLocation: keep(feedback.errorLocation),
    nextHint: keep(feedback.nextHint),
  };
}

export function isLeaking(text: string, secret: SecretContext): boolean {
  return (
    leaks(text, secret) ||
    leaksCalc(text, secret) ||
    leaksIntermediate(text, secret)
  );
}

export function dropLeakingText(
  text: string,
  secret: SecretContext,
): string | null {
  return keepSentences(text, (sentence) => isLeaking(sentence, secret));
}

export function dropLeakingSentences(
  feedback: TutorFeedback,
  secret: SecretContext,
): TutorFeedback {
  if (feedback.stepStatus === "CORRECT") return feedback;
  const keep = (text: string | null): string | null =>
    text === null ? null : dropLeakingText(text, secret);
  return {
    ...feedback,
    comment: keep(feedback.comment) ?? LEAK_FALLBACK_COMMENT,
    explanation: keep(feedback.explanation),
    guidingQuestion: keep(feedback.guidingQuestion),
    nextHint: keep(feedback.nextHint),
  };
}
