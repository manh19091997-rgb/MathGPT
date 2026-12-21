import {
  evaluateArithmetic,
  linEquationsEquivalent,
  makeRational,
  meetsConditions,
  parseAnswerValues,
  parseEquationLin,
  parseLinear,
  parseLinearEquation,
  rAdd,
  rDiv,
  rEqual,
  rMul,
  rSub,
  rToString,
  solveLinearEquation,
  solveLinearSystem,
  substituteAndCheck,
  type Conditions,
  type Lin,
  type Rational,
} from "./parser.ts";

export type VerificationMethod =
  | "arithmetic"
  | "linear_equation"
  | "equation_transformation"
  | "substitution"
  | "system_substitution"
  | "expression"
  | "expected_answer"
  | "none";

export interface VerificationOutcome {
  method: VerificationMethod;
  status: "verified" | "partial" | "unverified";
  definiteError: boolean;
  detail: string;
}

const UNVERIFIED: VerificationOutcome = {
  method: "none",
  status: "unverified",
  definiteError: false,
  detail: "Chưa có đủ cơ sở kiểm chứng trường hợp này.",
};

function extractSolutionValue(text: string): string | null {
  const match = text.match(/^\s*[xX]\s*=\s*([^=]+)$/);
  return match ? match[1].trim() : null;
}

function asRational(text: string): Rational | null {
  return evaluateArithmetic(text);
}

export function verifySolution(input: {
  content: string;
  questionText?: string;
  previousContent?: string;
  earlierLines?: string[];
  isFinalLine?: boolean;
}): VerificationOutcome {
  const step = withoutStepLabel(input.content);
  if (step.length === 0) return UNVERIFIED;

  const isFinal = input.isFinalLine !== false;

  const lines = step
    .split(/\r?\n/)
    .flatMap((line) => line.split(CONNECTOR))
    .flatMap(expandNumericChain)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length > 1) {
    const results: VerificationOutcome[] = [];
    let previous: string | undefined = input.previousContent;
    lines.forEach((line, index) => {
      const result = verifySolution({
        content: line,
        questionText: input.questionText,
        previousContent: previous,
        earlierLines: [...(input.earlierLines ?? []), ...lines.slice(0, index)],
        isFinalLine: index === lines.length - 1,
      });
      results.push(result);
      if (line.includes("=")) previous = line;
    });

    const wrongLine = results.find((result) => result.definiteError);
    if (wrongLine) return wrongLine;

    const allVerified = results.every((result) => result.status === "verified");
    if (allVerified) {
      return {
        method: results[0].method,
        status: "verified",
        definiteError: false,
        detail: "Toàn bộ các dòng trong bài làm đều đúng.",
      };
    }
    return {
      method: results[0].method,
      status: "partial",
      definiteError: false,
      detail:
        "Một phần trong bài làm đã được kiểm chứng, một số dòng chưa đủ cơ sở để kiểm tra.",
    };
  }

  const solutionValue = isSystemQuestion(input.questionText ?? "")
    ? null
    : extractSolutionValue(step);
  if (solutionValue !== null) {
    const value = asRational(solutionValue);
    const questionEquation = findEquation(input.questionText ?? "");
    if (value && questionEquation) {
      const equation = parseLinearEquation(questionEquation);
      if (equation) {
        const ok = substituteAndCheck(equation, value);
        return {
          method: "substitution",
          status: ok ? "verified" : "unverified",
          definiteError: !ok,
          detail: ok
            ? `Thay x = ${rToString(value)} vào phương trình: hai vế bằng nhau — nghiệm đúng.`
            : `Thay x = ${rToString(value)} vào phương trình: hai vế KHÔNG bằng nhau — nghiệm chưa đúng.`,
        };
      }
    }
    if (value && !questionEquation) {
      return {
        method: "substitution",
        status: "unverified",
        definiteError: false,
        detail:
          "Có giá trị nghiệm nhưng chưa tìm thấy phương trình để thay kiểm tra.",
      };
    }
    return UNVERIFIED;
  }

  // "Đáp án của hệ" chỉ có ý nghĩa với DÒNG CUỐI — dòng trung gian
  // (ví dụ "5x = 20") không phải đáp án, không được chấm theo tiêu chí đáp án.
  if (isFinal) {
    const multiAnswer = checkSystemAnswer(step, input.questionText ?? "");
    if (multiAnswer) return multiAnswer;
    if (
      !input.previousContent &&
      step.includes("=") &&
      isAnswerForm(step) &&
      findEquations(input.questionText ?? "").length >= 2
    ) {
      return {
        method: "none",
        status: "unverified",
        definiteError: false,
        detail:
          "Đề là hệ phương trình — cần đủ đáp án từng biến nên em chưa xác nhận dòng cuối này.",
      };
    }
  }

  const arithmeticMatch = step.match(/^([^=]+)=([^=]+)$/);
  if (arithmeticMatch) {
    const leftValue = asRational(arithmeticMatch[1]);
    const rightValue = asRational(arithmeticMatch[2]);

    if (leftValue && rightValue) {
      const ok = rEqual(leftValue, rightValue);
      return {
        method: "arithmetic",
        status: ok ? "verified" : "unverified",
        definiteError: !ok,
        detail: ok
          ? `Phép tính đúng: ${arithmeticMatch[1].trim()} = ${rToString(leftValue)}.`
          : `Phép tính chưa đúng: vế trái tính ra ${rToString(leftValue)} nhưng vế phải ghi ${rToString(rightValue)}.`,
      };
    }

    const current = parseEquationLin(step);
    if (current) {
      const referenceText =
        input.previousContent?.includes("=") === true
          ? input.previousContent
          : findEquation(input.questionText ?? "");
      const equivalent = referenceText
        ? equationTextsEquivalent(referenceText, step)
        : null;
      const referenceLabel =
        input.previousContent?.includes("=") === true ? "dòng trước" : "đề bài";

      if (equivalent === true) {
        return {
          method: "equation_transformation",
          status: "verified",
          definiteError: false,
          detail: `Phần biến đổi giữ nguyên nghiệm so với ${referenceLabel} — hợp lệ.`,
        };
      }

      if (equivalent === false) {
        const implied = impliedByQuestionSystem(
          current,
          input.questionText ?? "",
        );
        if (implied !== null) {
          return {
            method: "equation_transformation",
            status: implied ? "verified" : "unverified",
            definiteError: !implied,
            detail: implied
              ? "Dòng này là kết quả hợp lệ của hệ phương trình — cách làm khác vẫn đúng."
              : "Thay nghiệm của hệ vào dòng này: KHÔNG thỏa — phần biến đổi sai.",
          };
        }
        const reference = referenceText
          ? parseEquationLin(referenceText)
          : null;
        const substituted = reference
          ? substitutionMatches(current, reference, [
              ...(input.earlierLines ?? []),
              ...findEquations(input.questionText ?? ""),
            ])
          : null;
        if (substituted !== null) {
          return {
            method: "substitution",
            status: substituted ? "verified" : "unverified",
            definiteError: !substituted,
            detail: substituted
              ? `Thế ẩn từ dòng trên vào ${referenceLabel} — phép thế đúng.`
              : `Thế ẩn vào ${referenceLabel} nhưng kết quả KHÔNG khớp — em kiểm tra lại phép thế và khai triển.`,
          };
        }
        const mayBeAnotherSystemEquation =
          reference !== null &&
          isStandardForm(referenceText ?? "") &&
          isStandardForm(step) &&
          (variableCount(current) >= 2 ||
            variableCount(reference) >= 2 ||
            !sameVariables(current, reference));
        const eliminatedVariable =
          reference !== null && !sameVariables(current, reference);
        if (
          findEquations(input.questionText ?? "").length >= 2 ||
          mayBeAnotherSystemEquation ||
          eliminatedVariable
        ) {
          return {
            method: "linear_equation",
            status: "partial",
            definiteError: false,
            detail:
              "Phần biến đổi khác cách với dòng trước nhưng chưa đủ cơ sở để kết luận.",
          };
        }
        return {
          method: "equation_transformation",
          status: "unverified",
          definiteError: true,
          detail: `Phần biến đổi KHÔNG giữ nguyên nghiệm so với ${referenceLabel}. Em kiểm tra lại dấu khi chuyển vế nhé!`,
        };
      }

      if (equivalent === null) {
        const implied = impliedByQuestionSystem(
          current,
          input.questionText ?? "",
        );
        if (implied !== null) {
          return {
            method: "equation_transformation",
            status: implied ? "verified" : "unverified",
            definiteError: !implied,
            detail: implied
              ? "Dòng này là kết quả hợp lệ của hệ phương trình — cách làm khác vẫn đúng."
              : "Thay nghiệm của hệ vào dòng này: KHÔNG thỏa — phần biến đổi sai.",
          };
        }
      }

      return {
        method: "linear_equation",
        status: "partial",
        definiteError: false,
        detail:
          "Phương trình hợp lệ nhưng chưa đủ cơ sở để kiểm tra phép biến đổi.",
      };
    }

    return UNVERIFIED;
  }

  const value = asRational(step);
  if (value) {
    return {
      method: "arithmetic",
      status: "partial",
      definiteError: false,
      detail: `Biểu thức tính được ${rToString(value)}. Dòng này chưa có kết luận nên chưa kiểm chứng được đầy đủ.`,
    };
  }

  const linear = parseLinear(step);
  if (linear) {
    return {
      method: "expression",
      status: "partial",
      definiteError: false,
      detail: "Biểu thức đại số hợp lệ nhưng chưa có kết luận để kiểm chứng.",
    };
  }

  return UNVERIFIED;
}

export function verifyFinalAnswer(input: {
  questionText: string;
  finalAnswer: string;
  conditions?: Record<string, Conditions>;
}): VerificationOutcome {
  const system = checkSystemAnswer(
    input.finalAnswer,
    input.questionText,
    input.conditions,
  );
  if (system) return system;
  if (findEquations(input.questionText).length >= 2) return UNVERIFIED;

  const equationText = findEquation(input.questionText);
  const equation = equationText ? parseLinearEquation(equationText) : null;
  const value = extractSolutionValue(input.finalAnswer.trim())
    ? asRational(extractSolutionValue(input.finalAnswer.trim())!)
    : asRational(input.finalAnswer.trim());

  if (equation && value) {
    const ok = substituteAndCheck(equation, value);
    if (!ok) {
      return {
        method: "substitution",
        status: "unverified",
        definiteError: true,
        detail: `Thay x = ${rToString(value)} vào phương trình gốc: hai vế không bằng nhau.`,
      };
    }
    const solution = solveLinearEquation(equation);
    if (solution.unique !== null && !rEqual(solution.unique, value)) {
      return {
        method: "substitution",
        status: "unverified",
        definiteError: true,
        detail: `Nghiệm đúng khi thay nhưng phương trình có nghiệm duy nhất x = ${rToString(solution.unique)}.`,
      };
    }
    if (input.conditions && !meetsConditions(value, input.conditions.x ?? {})) {
      return {
        method: "substitution",
        status: "unverified",
        definiteError: true,
        detail: `Nghiệm x = ${rToString(value)} không thỏa điều kiện của đề bài.`,
      };
    }
    return {
      method: "substitution",
      status: "verified",
      definiteError: false,
      detail: `Nghiệm x = ${rToString(value)} thỏa mãn phương trình — đáp số đúng.`,
    };
  }

  return UNVERIFIED;
}

function isStandardForm(text: string): boolean {
  const match = text.match(/^([^=()]+)=([^=()]+)$/);
  if (!match || !asRational(match[2])) return false;
  const letters = match[1].match(/[a-zA-Z]/g) ?? [];
  return letters.length > 0 && new Set(letters).size === letters.length;
}

function eliminateWith(reference: Lin, source: Lin, name: string): Lin | null {
  const sourceCoefficient = source.c[name];
  const referenceCoefficient = reference.c[name];
  if (!sourceCoefficient || sourceCoefficient.n === 0 || !referenceCoefficient) {
    return null;
  }
  const factor = rDiv(referenceCoefficient, sourceCoefficient);
  const names = new Set([...Object.keys(reference.c), ...Object.keys(source.c)]);
  const c: Record<string, Rational> = {};
  for (const n of names) {
    const value = rSub(
      reference.c[n] ?? makeRational(0),
      rMul(factor, source.c[n] ?? makeRational(0)),
    );
    if (value.n !== 0) c[n] = value;
  }
  return { c, k: rSub(reference.k, rMul(factor, source.k)) };
}

function substitutionMatches(
  current: Lin,
  reference: Lin,
  sourceTexts: string[],
): boolean | null {
  const currentNames = new Set(variablesOf(current));
  const eliminated = variablesOf(reference).filter((n) => !currentNames.has(n));
  if (eliminated.length !== 1) return null;
  const comparable = sourceTexts
    .map((text) => parseEquationLin(withoutStepLabel(text)))
    .map((source) =>
      source ? eliminateWith(reference, source, eliminated[0]) : null,
    )
    .filter(
      (lin): lin is Lin =>
        lin !== null && variablesOf(lin).length > 0 && sameVariables(lin, current),
    );
  if (comparable.length === 0) return null;
  return comparable.some((lin) => linEquationsEquivalent(current, lin));
}

function variablesOf(eq: Lin): string[] {
  return Object.keys(eq.c).filter((name) => eq.c[name].n !== 0);
}

function variableCount(eq: Lin): number {
  return variablesOf(eq).length;
}

function sameVariables(a: Lin, b: Lin): boolean {
  const left = variablesOf(a);
  const right = new Set(variablesOf(b));
  return left.length === right.size && left.every((name) => right.has(name));
}

export function finalAnswerStated(
  lastLine: string,
  questionText: string,
): boolean | null {
  if (isSystemQuestion(questionText)) {
    return (
      verifyFinalAnswer({ questionText, finalAnswer: lastLine }).status ===
      "verified"
    );
  }
  const equationText = findEquation(questionText);
  const equation = equationText ? parseLinearEquation(equationText) : null;
  if (!equation) return null;
  const solution = solveLinearEquation(equation);
  if (solution.unique === null) return null;
  const parsed = parseAnswerValues(lastLine, ["x"]);
  if (!parsed || parsed.ambiguous || !parsed.values.x) return false;
  return rEqual(parsed.values.x, solution.unique);
}

export function systemVariables(questionText: string): string[] | null {
  const eqStrings = findEquations(questionText);
  if (eqStrings.length < 2) return null;
  const eqs = eqStrings.map(parseEquationLin);
  if (eqs.some((e) => e === null)) return null;
  const solved = solveLinearSystem(eqs as Lin[]);
  return solved.sol ? Object.keys(solved.sol) : null;
}

export function hasUniqueSolution(questionText: string): boolean {
  if (systemVariables(questionText)) return true;
  if (isSystemQuestion(questionText)) return false;
  const equationText = findEquation(questionText);
  const equation = equationText ? parseLinearEquation(equationText) : null;
  return equation !== null && solveLinearEquation(equation).unique !== null;
}

export function isSystemQuestion(text: string): boolean {
  return findEquations(text).length >= 2;
}

const GIVEN_VALUE = /^[A-Za-z]{1,3}\s*=\s*[-+]?\d+(?:[.,]\d+)?$/;

function isNonlinearSpan(text: string, start: number, end: number): boolean {
  const span = text.slice(start, end);
  if (span.includes("^")) return true;
  const before = text[start - 1] ?? " ";
  const after = text[end] ?? " ";
  if ("²³{".includes(after)) return true;
  return "²³}".includes(before) && /^\s*[-+*/:]/.test(span);
}

function findEquations(text: string): string[] {
  const allowed = /[0-9a-zA-Z(),+\-*/^:. ]/;
  const found: string[] = [];
  const suspect = (s: string): boolean =>
    /\d[, ]\s+\d/.test(s) || /\d\s+[a-zA-Z]$/.test(s);

  for (let i = 0; i < text.length; i += 1) {
    if (text[i] !== "=") continue;

    let start = i;
    while (start > 0 && allowed.test(text[start - 1])) start -= 1;
    let end = i + 1;
    while (end < text.length && allowed.test(text[end])) end += 1;
    if (isNonlinearSpan(text, start, end)) continue;

    for (
      let trimFront = 0;
      trimFront <= 40 && start + trimFront < i;
      trimFront += 1
    ) {
      let done = false;
      for (
        let trimBack = 0;
        trimBack <= 40 && end - trimBack > i;
        trimBack += 1
      ) {
        const candidate = text.slice(start + trimFront, end - trimBack).trim();
        if (candidate && !suspect(candidate) && parseEquationLin(candidate)) {
          if (!GIVEN_VALUE.test(candidate)) found.push(candidate);
          done = true;
          break;
        }
      }
      if (done) break;
    }
  }
  return [...new Set(found)];
}

function equationTextsEquivalent(
  first: string,
  second: string,
): boolean | null {
  const a = parseEquationLin(first);
  const b = parseEquationLin(second);
  if (!a || !b) return null;
  return linEquationsEquivalent(a, b);
}

function linSatisfies(eq: Lin, sol: Record<string, Rational>): boolean | null {
  if (Object.keys(eq.c).some((n) => !(n in sol))) return null;
  let sum = eq.k;
  for (const [n, v] of Object.entries(eq.c)) sum = rAdd(sum, rMul(v, sol[n]));
  return rEqual(sum, makeRational(0));
}

function impliedByQuestionSystem(
  eq: Lin,
  questionText: string,
): boolean | null {
  const eqStrings = findEquations(questionText);
  if (eqStrings.length < 2) return null;
  const eqs = eqStrings.map(parseEquationLin);
  if (eqs.some((e) => e === null)) return null;
  const solved = solveLinearSystem(eqs as Lin[]);
  if (!solved.sol) return null;
  return linSatisfies(eq, solved.sol);
}

function isAnswerForm(text: string): boolean {
  const parts = text.split("=");
  if (parts.length !== 2) return true;
  return /(?<![0-9A-Za-z])[A-Za-z]$|\(\s*[A-Za-z]\s*[;,]\s*[A-Za-z]\s*\)$/.test(
    parts[0].trim(),
  );
}

function checkSystemAnswer(
  answerText: string,
  questionText: string,
  conditions?: Record<string, Conditions>,
): VerificationOutcome | null {
  if (!isAnswerForm(answerText)) return null;
  const eqStrings = findEquations(questionText);
  if (eqStrings.length < 2) return null;
  const eqs = eqStrings.map(parseEquationLin);
  if (eqs.some((e) => e === null)) return null;

  const solved = solveLinearSystem(eqs as Lin[]);
  if (!solved.sol) {
    if (solved.reason === "unsupported") return null;
    return {
      method: "none",
      status: "unverified",
      definiteError: false,
      detail:
        solved.reason === "infinite"
          ? "Hệ phương trình có vô số nghiệm — không có đáp án duy nhất để đối chiếu."
          : "Hệ phương trình vô nghiệm — đáp án của em không thể đúng.",
    };
  }
  const sol = solved.sol;
  const keys = Object.keys(sol);
  const parsed = parseAnswerValues(answerText, keys);
  if (!parsed) return null;

  const given = parsed.values;
  const givenKeys = Object.keys(given);
  if (!givenKeys.length || !givenKeys.every((k) => keys.includes(k))) {
    return null;
  }

  const conditionFail = (vals: Record<string, Rational>): string | null => {
    if (!conditions) return null;
    for (const [k, c] of Object.entries(conditions)) {
      const v = vals[k];
      if (v !== undefined && !meetsConditions(v, c)) {
        return `Nghiệm ${k} = ${rToString(v)} không thỏa điều kiện của đề bài.`;
      }
    }
    return null;
  };

  const matches = (vals: Record<string, Rational>): boolean =>
    keys.every((k) => k in vals && rEqual(vals[k], sol[k]));

  const solutionText = keys
    .map((k) => `${k} = ${rToString(sol[k])}`)
    .join(", ");

  const complete = keys.every((k) => k in given);
  if (complete && matches(given)) {
    const cond = conditionFail(given);
    if (cond) {
      return {
        method: "system_substitution",
        status: "unverified",
        definiteError: true,
        detail: cond,
      };
    }
    return {
      method: "system_substitution",
      status: "verified",
      definiteError: false,
      detail: `Thay (${solutionText}) vào hệ: cả hai phương trình thỏa — nghiệm đúng.`,
    };
  }

  if (keys.length === 2 && givenKeys.length === 2) {
    const [k1, k2] = keys;
    if (k1 in given && k2 in given) {
      const swapped: Record<string, Rational> = {
        [k1]: given[k2],
        [k2]: given[k1],
      };
      if (matches(swapped)) {
        return {
          method: "system_substitution",
          status: "unverified",
          definiteError: true,
          detail: `Hai giá trị ĐÚNG nhưng ĐẢO VỊ TRÍ: theo hệ, nghiệm đúng là ${solutionText}.`,
        };
      }
    }
  }

  if (complete) {
    return {
      method: "system_substitution",
      status: "unverified",
      definiteError: true,
      detail: `Thay đáp án vào hệ: hai vế KHÔNG bằng nhau. Đáp án đúng là ${solutionText}.`,
    };
  }

  return null;
}

function findEquation(text: string): string | null {
  const allowed = /[0-9xX()+\-*/^:. ]/;

  for (let i = 0; i < text.length; i += 1) {
    if (text[i] !== "=") continue;

    let start = i;
    while (start > 0 && allowed.test(text[start - 1])) start -= 1;
    let end = i + 1;
    while (end < text.length && allowed.test(text[end])) end += 1;
    if (isNonlinearSpan(text, start, end)) continue;

    for (
      let trimFront = 0;
      trimFront <= 20 && start + trimFront < i;
      trimFront += 1
    ) {
      for (
        let trimBack = 0;
        trimBack <= 20 && end - trimBack > i;
        trimBack += 1
      ) {
        const candidate = text.slice(start + trimFront, end - trimBack).trim();
        if (parseLinearEquation(candidate)) return candidate;
      }
    }
  }
  return null;
}

export function solveEquationText(equationText: string): string | null {
  const equation = parseLinearEquation(equationText);
  if (!equation) return null;
  const solution = solveLinearEquation(equation);
  if (solution.unique === null) {
    return solution.reason === "infinite" ? "vô số nghiệm" : "vô nghiệm";
  }
  return `x = ${rToString(solution.unique)}`;
}

const STEP_LABEL = /^\s*(?:bước|b)\s*\d+\s*[:.)]\s*/i;
const DOT_PRODUCT = /(\d)\.(\d)/g;

export function readDotAsProduct(text: string): string | null {
  const product = text.replace(DOT_PRODUCT, "$1*$2");
  return product === text ? null : product;
}

const CONNECTOR = /\s+(?:nên|suy ra|do đó)\s+|\s*(?:=>|⇒|⟹)\s*/i;

const BARE_NAME = /^[\s$]*[\p{L}Δ][\p{L}\d_]*[\s$]*$/u;

function expandNumericChain(line: string): string[] {
  const parts = line.split("=");
  if (parts.length < 3 || BARE_NAME.test(parts[0])) return [line];
  const tail = parts.slice(1);
  if (!tail.every((part) => evaluateArithmetic(part.replace(/\$/g, "")))) {
    return [line];
  }
  return tail.map((part) => `${parts[0].trim()} = ${part.trim()}`);
}

function withoutStepLabel(text: string): string {
  return text.trim().replace(STEP_LABEL, "");
}

function verifyLineAsWritten(input: {
  content: string;
  questionText?: string;
  previousContent?: string;
  earlierLines?: string[];
  isFinalLine?: boolean;
}): VerificationOutcome {
  const content = withoutStepLabel(input.content);
  const previousContent =
    input.previousContent === undefined
      ? undefined
      : withoutStepLabel(input.previousContent);
  if (input.isFinalLine !== false) {
    const final = verifyFinalAnswer({
      questionText: input.questionText ?? "",
      finalAnswer: content,
    });
    if (final.status === "verified" || final.definiteError) return final;
  }
  return verifySolution({ ...input, content, previousContent });
}

export function verifyAnswerLine(input: {
  content: string;
  questionText?: string;
  previousContent?: string;
  earlierLines?: string[];
  isFinalLine?: boolean;
}): VerificationOutcome {
  const outcome = verifyLineAsWritten(input);
  const product = readDotAsProduct(input.content);
  if (!outcome.definiteError || product === null) return outcome;
  const asProduct = verifyLineAsWritten({ ...input, content: product });
  return asProduct.definiteError ? outcome : asProduct;
}

export function firstWrongLine(
  lines: readonly string[],
  questionText: string,
): { line: string; outcome: VerificationOutcome } | null {
  for (let i = 0; i < lines.length; i += 1) {
    const outcome = verifyAnswerLine({
      content: lines[i],
      questionText,
      previousContent: i > 0 ? lines[i - 1] : undefined,
      earlierLines: lines.slice(0, i),
      isFinalLine: i === lines.length - 1,
    });
    if (outcome.definiteError) return { line: lines[i], outcome };
  }
  return null;
}

export function verificationNotes(
  lines: readonly string[],
  questionText: string,
): string[] {
  const out: string[] = [];
  lines.forEach((line, i) => {
    const o = verifyAnswerLine({
      content: line,
      questionText,
      previousContent: i > 0 ? lines[i - 1] : undefined,
      earlierLines: lines.slice(0, i),
      isFinalLine: i === lines.length - 1,
    });
    if (o.status === "verified") out.push(`Dòng ${i + 1}: ĐÚNG — ${o.detail}`);
    else if (o.definiteError) out.push(`Dòng ${i + 1}: SAI — ${o.detail}`);
  });
  return out;
}

export interface AnswerAnalysis {
  lines: string[];
  errorLine: string | null;
  verification: VerificationOutcome;
}

export function analyzeAnswerText(
  answer: string,
  questionText: string,
): AnswerAnalysis {
  const lines = answer
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const wrong = firstWrongLine(lines, questionText);
  if (wrong) {
    return { lines, errorLine: wrong.line, verification: wrong.outcome };
  }

  const verification = lines.length
    ? verifyAnswerLine({ content: lines.join("\n"), questionText })
    : {
        method: "none" as const,
        status: "unverified" as const,
        definiteError: false,
        detail: "Em chưa nhập bài làm nào.",
      };

  return { lines, errorLine: null, verification };
}

export { makeRational };
