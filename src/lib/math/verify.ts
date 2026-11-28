import {
  evaluateArithmetic,
  equationsEquivalent,
  makeRational,
  parseLinear,
  parseLinearEquation,
  rEqual,
  rToString,
  solveLinearEquation,
  substituteAndCheck,
  type Rational,
} from "./parser.ts";

/**
 * MathVerificationService (Phần VIII – đặc tả).
 *
 * Dịch vụ kiểm chứng toán học ĐỘC LẬP với AI: chịu trách nhiệm xác
 * minh những trường hợp được hỗ trợ (phép tính, phân số, biểu thức
 * đại số, phương trình bậc nhất, thay nghiệm). Khi không thể xác
 * minh, trả về trạng thái "unverified" — KHÔNG tuyên bố đúng/sai
 * khi thiếu cơ sở.
 *
 * Kết quả này được cung cấp cho AI như "sự thật toán học" để AI
 * không thể nhận xét sai về mặt tính toán.
 */

export type VerificationMethod =
  | "arithmetic"
  | "linear_equation"
  | "equation_transformation"
  | "substitution"
  | "expression"
  | "none";

export interface VerificationOutcome {
  method: VerificationMethod;
  status: "verified" | "partial" | "unverified";
  /** Giải thích ngắn bằng tiếng Việt. */
  detail: string;
}

const UNVERIFIED: VerificationOutcome = {
  method: "none",
  status: "unverified",
  detail: "Chưa có đủ cơ sở kiểm chứng trường hợp này.",
};

/** Tách nội dung dạng "x = 5" hoặc "x=5" thành giá trị nghiệm. */
function extractSolutionValue(text: string): string | null {
  const match = text.match(/^\s*[xX]\s*=\s*([^=]+)$/);
  return match ? match[1].trim() : null;
}

/** Đánh giá một chuỗi là số (kể cả phân số "3/4", "15 : 3"). */
function asRational(text: string): Rational | null {
  return evaluateArithmetic(text);
}

/**
 * Kiểm tra một bước giải cụ thể của học sinh.
 *
 * @param input.stepContent   Nội dung bước học sinh nhập.
 * @param input.questionText  Nội dung đề bài (để lấy phương trình gốc).
 * @param input.previousStep  Bước liền trước (nếu có) để kiểm tra tính tương đương.
 */
export function verifyStep(input: {
  stepContent: string;
  questionText?: string;
  previousStep?: string;
}): VerificationOutcome {
  const step = input.stepContent.trim();
  if (step.length === 0) return UNVERIFIED;

  // ---------- 0. Bước nhiều dòng: kiểm tra từng dòng, giữ bước liền trước ----------
  const lines = step
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length > 1) {
    const results: VerificationOutcome[] = [];
    let previous: string | undefined = input.previousStep;
    for (const line of lines) {
      const result = verifyStep({
        stepContent: line,
        questionText: input.questionText,
        previousStep: previous,
      });
      results.push(result);
      // Dòng chứa phương trình trở thành bước so sánh cho dòng sau.
      if (line.includes("=")) previous = line;
    }

    const wrongLine = results.find(
      (result) =>
        result.status === "unverified" &&
        (result.detail.includes("KHÔNG") ||
          result.detail.includes("chưa đúng") ||
          result.detail.includes("không bằng nhau")),
    );
    if (wrongLine) return wrongLine;

    const allVerified = results.every((result) => result.status === "verified");
    if (allVerified) {
      return {
        method: results[0].method,
        status: "verified",
        detail: "Toàn bộ các dòng trong bước này đều đúng.",
      };
    }
    return {
      method: results[0].method,
      status: "partial",
      detail:
        "Một phần trong bước này đã được kiểm chứng, một số dòng chưa đủ cơ sở để kiểm tra.",
    };
  }

  // ---------- 1. Bước có dạng "x = giá trị": kiểm tra thay nghiệm ----------
  const solutionValue = extractSolutionValue(step);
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
        detail: "Có giá trị nghiệm nhưng chưa tìm thấy phương trình để thay kiểm tra.",
      };
    }
    return UNVERIFIED;
  }

  // ---------- 2. Bước là một phép tính: "20 - 5 = 15" ----------
  const arithmeticMatch = step.match(/^([^=]+)=([^=]+)$/);
  if (arithmeticMatch) {
    const leftValue = asRational(arithmeticMatch[1]);
    const rightValue = asRational(arithmeticMatch[2]);

    // 2a. Cả hai vế là số: kiểm tra phép tính.
    if (leftValue && rightValue) {
      const ok = rEqual(leftValue, rightValue);
      return {
        method: "arithmetic",
        status: ok ? "verified" : "unverified",
        detail: ok
          ? `Phép tính đúng: ${arithmeticMatch[1].trim()} = ${rToString(leftValue)}.`
          : `Phép tính chưa đúng: vế trái tính ra ${rToString(leftValue)} nhưng vế phải ghi ${rToString(rightValue)}.`,
      };
    }

    // 2b. Hai vế có x: kiểm tra tính tương đương với bước trước / đề bài.
    const current = parseLinearEquation(step);
    if (current) {
      const referenceText =
        input.previousStep?.includes("=") === true
          ? input.previousStep
          : findEquation(input.questionText ?? "");
      const reference = referenceText
        ? parseLinearEquation(referenceText)
        : null;

      if (reference) {
        const ok = equationsEquivalent(reference, current);
        const referenceLabel =
          input.previousStep?.includes("=") === true ? "bước trước" : "đề bài";
        return {
          method: "equation_transformation",
          status: ok ? "verified" : "unverified",
          detail: ok
            ? `Bước biến đổi giữ nguyên nghiệm so với ${referenceLabel} — hợp lệ.`
            : `Bước biến đổi KHÔNG giữ nguyên nghiệm so với ${referenceLabel}. Em kiểm tra lại dấu khi chuyển vế nhé!`,
        };
      }

      // Không có gì để so — kiểm tra tối thiểu phương trình tự nhất quán.
      return {
        method: "linear_equation",
        status: "partial",
        detail: "Phương trình hợp lệ nhưng chưa đủ cơ sở để kiểm tra phép biến đổi.",
      };
    }

    return UNVERIFIED;
  }

  // ---------- 3. Bước là một biểu thức (không có =) ----------
  const value = asRational(step);
  if (value) {
    return {
      method: "arithmetic",
      status: "partial",
      detail: `Biểu thức tính được ${rToString(value)}. Bước này chưa có kết luận nên chưa kiểm chứng được đầy đủ.`,
    };
  }

  // ---------- 4. Bước có chứa x nhưng không có = ----------
  const linear = parseLinear(step);
  if (linear) {
    return {
      method: "expression",
      status: "partial",
      detail: "Biểu thức đại số hợp lệ (dạng ax + b) nhưng chưa có kết luận để kiểm chứng.",
    };
  }

  // ---------- 5. Không phân tích được ----------
  return UNVERIFIED;
}

/**
 * Kiểm tra nghiệm cuối cùng cho một câu hỏi.
 * @returns Kết quả kiểm chứng hoặc unverified.
 */
export function verifyFinalAnswer(input: {
  questionText: string;
  finalAnswer: string;
}): VerificationOutcome {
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
        detail: `Thay x = ${rToString(value)} vào phương trình gốc: hai vế không bằng nhau.`,
      };
    }
    // Đúng nghiệm — nhưng cũng kiểm tra xem có phải nghiệm duy nhất không.
    const solution = solveLinearEquation(equation);
    if (solution.unique !== null && !rEqual(solution.unique, value)) {
      return {
        method: "substitution",
        status: "unverified",
        detail: `Nghiệm đúng khi thay nhưng phương trình có nghiệm duy nhất x = ${rToString(solution.unique)}.`,
      };
    }
    return {
      method: "substitution",
      status: "verified",
      detail: `Nghiệm x = ${rToString(value)} thỏa mãn phương trình — đáp số đúng.`,
    };
  }

  return UNVERIFIED;
}

/**
 * Tìm biểu thức phương trình (có dấu =) trong văn bản đề bài.
 * Cắt dần hai phía cho tới khi phân tích được — tránh dính các ký
 * tự của câu tiếng Việt (ví dụ "phương trình: 3x + 5 = 20").
 */
function findEquation(text: string): string | null {
  const allowed = /[0-9xX()+\-*/^:. ]/;

  for (let i = 0; i < text.length; i += 1) {
    if (text[i] !== "=") continue;

    let start = i;
    while (start > 0 && allowed.test(text[start - 1])) start -= 1;
    let end = i + 1;
    while (end < text.length && allowed.test(text[end])) end += 1;

    // Thử rút gọn dần từ hai phía (tối đa 20 ký tự mỗi phía).
    for (let trimFront = 0; trimFront <= 20 && start + trimFront < i; trimFront += 1) {
      for (let trimBack = 0; trimBack <= 20 && end - trimBack > i; trimBack += 1) {
        const candidate = text.slice(start + trimFront, end - trimBack).trim();
        if (parseLinearEquation(candidate)) return candidate;
      }
    }
  }
  return null;
}

/** Giá trị nghiệm của một phương trình dạng chuỗi (để AI đối chiếu). */
export function solveEquationText(
  equationText: string,
): string | null {
  const equation = parseLinearEquation(equationText);
  if (!equation) return null;
  const solution = solveLinearEquation(equation);
  if (solution.unique === null) {
    return solution.reason === "infinite" ? "vô số nghiệm" : "vô nghiệm";
  }
  return `x = ${rToString(solution.unique)}`;
}

export { makeRational };
