function latex(t: string): string {
  return t
    .replace(
      /\\(?:d|t)?frac(?:\{(-?\d+)\}|(\d))(?:\{(\d+)\}|(\d))/g,
      (m, a1?: string, a2?: string, b1?: string, b2?: string) => {
        const a = a1 ?? a2!;
        const b = b1 ?? b2!;
        return +b ? String(+(Number(a) / Number(b)).toFixed(4)) : m;
      },
    )
    .replace(/\\left|\\right|\\,|\\;|\\!/g, "");
}

export function norm(t: string): string {
  return latex(t)
    .replace(/(\d+)[.,\s](?=\d{3}\b)/g, (m, intPart: string) =>
      intPart === "0" ? m : m.slice(0, -1),
    )
    .replace(/(?<=\d),(?=\d)/g, ".")
    .replace(
      /(?<!Dòng\s)(?<![\d/.])(\d+)\s*\/\s*(\d+)(?![\d/])/g,
      (m, a: string, b: string) =>
        +b ? String(+(Number(a) / Number(b)).toFixed(4)) : m,
    )
    .replace(/(\d+(?:\.\d+)?)\s*(?:k|nghìn|ngàn)\b/gi, (_, n: string) =>
      String(Math.round(Number(n) * 1000)),
    );
}

const REF_LABEL =
  "(?<!\\p{L})(dòng|bước|phương\\s+trình|(?<!(?:chú|lưu|để|đồng)\\s+)ý)";
const REF_NUM = "\\$?\\(?\\d{1,2}\\)?\\$?";
const REF_JOIN = "\\s*(?:và|với|đến|–|-)\\s*(?:(?:dòng|bước|phương\\s+trình|ý)\\s+)?";
const NOT_A_VALUE =
  "(?!\\s*(?:là|bằng|chính|mới|sẽ|thì|cũng|phải|thỏa|thoả|nghiệm)(?!\\p{L}))";
const REF_END = "(?![\\p{L}\\d$)]|[.,]\\d|\\s*[=+*/^]|\\s*[-−–]\\s*\\d)";

const LINE_REF = new RegExp(
  `${REF_LABEL}\\s+(?:thứ\\s+|số\\s+)?${REF_NUM}(?:(?:\\s*,\\s*${REF_NUM})*(?:${REF_JOIN}${REF_NUM})+${NOT_A_VALUE})?${REF_END}`,
  "giu",
);

const isAscending = (nums: number[]): boolean =>
  nums.every((n, i) => i === 0 || n > nums[i - 1]);

export const replaceLineRefs = (
  t: string,
  replacer: (ref: string, label: string) => string,
): string =>
  t.replace(LINE_REF, (ref, label: string) =>
    isAscending((ref.match(/\d+/g) ?? []).map(Number))
      ? replacer(ref, label)
      : ref,
  );

export const maskLineRefs = (t: string): string =>
  replaceLineRefs(t, (_ref, label) => label);

export const numsIn = (t: string): string[] =>
  norm(t).match(/\d+(?:\.\d+)?/g) ?? [];

export const signedNumsIn = (t: string): string[] =>
  norm(t).match(/-\d+(?:\.\d+)?/g) ?? [];

export function hasNum(text: string, n: string): boolean {
  return new RegExp(`(?<!\\d)${n.replace(/\./g, "\\.")}(?!\\d)`).test(
    norm(text),
  );
}

export function hasSignedNum(text: string, n: string): boolean {
  const esc = n.replace(/\./g, "\\.");
  return new RegExp(`(?<![\\d.])${esc}(?!\\d|\\.(?=\\d))`).test(norm(text));
}

export const canon = (s: string): string =>
  s
    .toLowerCase()
    .replace(/\\(left|right|,|;)/g, "")
    .replace(/[\s$]/g, "")
    .replace(/[−–]/g, "-");

export function hasWord(text: string, w: string): boolean {
  const lines = text.split(/\n+/);
  if (lines.length > 1 && lines.some((l) => hasWordIn(canon(l), w))) {
    return true;
  }
  return hasWordIn(canon(text), w);
}

function hasWordIn(t: string, w: string): boolean {
  for (let i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + 1)) {
    const nx = t[i + w.length] ?? "";
    const nn = t[i + w.length + 1] ?? "";
    const longer = /\d/.test(nx) || (/[.,]/.test(nx) && /\d/.test(nn));
    const glued =
      (/^[\da-z]/i.test(w) && /\d/.test(t[i - 1] ?? "")) ||
      (/^[a-z]=/i.test(w) && /[-+*/^)]/.test(t[i - 1] ?? ""));
    if (!longer && !glued) return true;
  }
  return false;
}

export interface SecretContext {
  expectedAnswer: string;
  referenceSolution?: string;
  problem: string;
  studentWork: string[];
}

const knownText = (s: SecretContext): string =>
  [s.problem, ...s.studentWork].join("\n");

export function answerSecrets(s: SecretContext): string[] {
  const known = new Set(numsIn(s.studentWork.join("\n")));
  const fromAnswer = numsIn(s.expectedAnswer ?? "");
  const fromSteps = numsIn(s.referenceSolution ?? "").filter(
    (n) => n.length >= 3 || n.includes("."),
  );
  return [...new Set([...fromAnswer, ...fromSteps])].filter(
    (n) => !known.has(n),
  );
}

export function signedAnswerSecrets(s: SecretContext): string[] {
  const known = new Set(signedNumsIn(s.studentWork.join("\n")));
  const fromAnswer = signedNumsIn(s.expectedAnswer ?? "");
  const fromSteps = signedNumsIn(s.referenceSolution ?? "").filter(
    (n) => n.length >= 4 || n.includes("."),
  );
  return [...new Set([...fromAnswer, ...fromSteps])].filter(
    (n) => !known.has(n),
  );
}

function assertsNum(text: string, n: string): boolean {
  return new RegExp(
    `(?:=|bằng|là)\\s*${n.replace(/\./g, "\\.")}(?!\\d|[.,]\\d)`,
    "i",
  ).test(norm(text));
}

export function leaks(reply: string, s: SecretContext): boolean {
  const prose = maskLineRefs(reply);
  const inProblem = new Set(numsIn(s.problem));
  const secrets = answerSecrets(s);
  if (
    secrets.some((n) =>
      inProblem.has(n) ? assertsNum(prose, n) : hasNum(prose, n),
    )
  ) {
    return true;
  }

  const signedSecrets = signedAnswerSecrets(s);
  if (signedSecrets.some((n) => hasSignedNum(prose, n))) return true;

  const answer = canon(s.expectedAnswer ?? "");
  if (
    answer.length >= 3 &&
    /[\d=+\-*/^()]/.test(answer) &&
    !canon(knownText(s)).includes(answer) &&
    hasWord(reply, answer)
  ) {
    return true;
  }
  return false;
}

const calcForm = (s: string): string =>
  s
    .replace(
      /(?<![\p{L}])chia\s+(\d+(?:[.,]\d+)?)\s+cho\s+(?=\d)/giu,
      "$1 / ",
    )
    .replace(/(?<=\d)\s*chia(?:\s+cho)?\s+(?=\d)/giu, " / ")
    .replace(/(?<=\d)\s*nhân(?:\s+với)?\s+(?=\d)/giu, " * ")
    .replace(/(?<=\d)\s*cộng(?:\s+với)?\s+(?=\d)/giu, " + ")
    .replace(/(?<=\d)\s*trừ(?:\s+đi)?\s+(?=\d)/giu, " - ")
    .replace(/\\(times|cdot)/g, "*")
    .replace(/\\div/g, "/")
    .replace(/[−–]/g, "-")
    .replace(/[×x]/g, (c, i, str) =>
      /\d\s*$/.test(str.slice(0, i)) && /^\s*\d/.test(str.slice(i + 1))
        ? "*"
        : c,
    )
    .replace(/÷/g, "/");

function isSecretValue(value: number, secrets: Set<string>): boolean {
  return [...secrets].some((n) => {
    const decimals = n.split(".")[1]?.length ?? 0;
    return decimals > 0
      ? value.toFixed(decimals) === n
      : String(+value.toFixed(4)) === n;
  });
}

export function leaksCalc(reply: string, s: SecretContext): boolean {
  const known = new Set(numsIn(s.studentWork.join("\n")));
  const secret = new Set(
    [
      ...numsIn(s.expectedAnswer ?? ""),
      ...numsIn(s.referenceSolution ?? "").filter(
        (n) => n.length >= 3 || n.includes("."),
      ),
    ].filter((n) => !known.has(n)),
  );
  if (!secret.size) return false;

  const t = maskLineRefs(calcForm(reply));
  const mine = calcForm(s.studentWork.join("\n")).replace(/\s+/g, "");
  for (const m of t.matchAll(
    /(\d+(?:[.,]\d+)?)\s*([+\-*/:])\s*(\d+(?:[.,]\d+)?)/g,
  )) {
    const a = parseFloat(m[1].replace(",", "."));
    const b = parseFloat(m[3].replace(",", "."));
    const r =
      m[2] === "+"
        ? a + b
        : m[2] === "-"
          ? a - b
          : m[2] === "*"
            ? a * b
            : b === 0
              ? NaN
              : a / b;
    if (!(Number.isFinite(r) && isSecretValue(Math.abs(r), secret))) {
      continue;
    }
    const after = t.slice((m.index ?? 0) + m[0].length);
    const written = after.match(/^\s*=\s*(-?\d+(?:[.,]\d+)?)/);
    if (
      written &&
      Math.abs(parseFloat(written[1].replace(",", ".")) - r) > 1e-9
    ) {
      continue;
    }
    const resultWritten = /^\s*=/.test(after);
    if (!resultWritten && mine.includes(m[0].replace(/\s+/g, ""))) continue;
    return true;
  }
  return false;
}

const EXPR_EQ =
  /([A-Za-z0-9]+(?:\s*[+\-*/^]\s*[A-Za-z0-9.]+)*)\s*=\s*(-?\d+(?:\.\d+)?)/g;

export function leaksIntermediate(reply: string, s: SecretContext): boolean {
  const allow = [s.problem, ...s.studentWork]
    .join("\n")
    .replace(/\s+/g, "")
    .toLowerCase();
  const secretNums = new Set(
    numsIn(`${s.expectedAnswer ?? ""}\n${s.referenceSolution ?? ""}`),
  );
  for (const m of reply.matchAll(EXPR_EQ)) {
    const expr = m[0].replace(/\s+/g, "").toLowerCase();
    const value = numsIn(m[2])[0] ?? m[2];
    if (secretNums.has(value) && !allow.includes(expr)) return true;
  }
  return false;
}
