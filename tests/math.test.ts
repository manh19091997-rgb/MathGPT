import { describe, expect, it } from "vitest";

import {
  evaluateArithmetic,
  parseLinear,
  parseLinearEquation,
  rToString,
  solveLinearEquation,
  equationsEquivalent,
  substituteAndCheck,
  makeRational,
} from "@/lib/math/parser";
import { verifyStep, verifyFinalAnswer, solveEquationText } from "@/lib/math/verify";

/**
 * Kiểm thử MathVerificationService — Phần VIII (đặc tả):
 * phép tính, phân số, biểu thức đại số, phương trình bậc nhất,
 * thay nghiệm, kiểm tra phép biến đổi. TUYỆT ĐỐI không eval.
 */

describe("Số học và phân số", () => {
  it("tính phép cộng trừ nhân chia cơ bản", () => {
    expect(rToString(evaluateArithmetic("20 - 5")!)).toBe("15");
    expect(rToString(evaluateArithmetic("15 : 3")!)).toBe("5");
    expect(rToString(evaluateArithmetic("2 * 3 + 4")!)).toBe("10");
  });

  it("tính phân số chính xác", () => {
    expect(rToString(evaluateArithmetic("1/2 + 1/3")!)).toBe("5/6");
    expect(rToString(evaluateArithmetic("3/4 - 1/4")!)).toBe("1/2");
  });

  it("hỗ trợ ngoặc và nhân ngầm", () => {
    expect(rToString(evaluateArithmetic("2(3 + 4)")!)).toBe("14");
    expect(rToString(evaluateArithmetic("(1 + 2)(3 + 4)")!)).toBe("21");
  });

  it("hỗ trợ lũy thừa", () => {
    expect(rToString(evaluateArithmetic("2^3")!)).toBe("8");
    expect(rToString(evaluateArithmetic("2^-2")!)).toBe("1/4");
  });

  it("không thực thi mã tùy ý (không eval)", () => {
    // Các chuỗi nguy hiểm phải bị từ chối — không được tính toán.
    expect(evaluateArithmetic("process.exit(1)")).toBeNull();
    expect(evaluateArithmetic("require('fs')")).toBeNull();
    expect(evaluateArithmetic("constructor.constructor('x')()")).toBeNull();
    expect(evaluateArithmetic("alert(1)")).toBeNull();
  });

  it("từ chối chia cho 0", () => {
    expect(evaluateArithmetic("1/0")).toBeNull();
    expect(evaluateArithmetic("5 : 0")).toBeNull();
  });
});

describe("Biểu thức tuyến tính", () => {
  it("phân tích ax + b", () => {
    const expr = parseLinear("3x + 5")!;
    expect(expr.a).toEqual(makeRational(3));
    expect(expr.b).toEqual(makeRational(5));
  });

  it("phân tích biểu thức có x ở vế sau", () => {
    const expr = parseLinear("20 - 5x")!;
    expect(expr.a).toEqual(makeRational(-5));
    expect(expr.b).toEqual(makeRational(20));
  });

  it("hệ số ẩn mặc định là 1", () => {
    const expr = parseLinear("x + 1")!;
    expect(expr.a).toEqual(makeRational(1));
  });
});

describe("Phương trình bậc nhất", () => {
  const equation = parseLinearEquation("3x + 5 = 20")!;

  it("giải phương trình", () => {
    const solution = solveLinearEquation(equation);
    expect(solution.unique).toEqual(makeRational(5));
  });

  it("thay nghiệm đúng", () => {
    expect(substituteAndCheck(equation, makeRational(5))).toBe(true);
  });

  it("thay nghiệm sai", () => {
    expect(substituteAndCheck(equation, makeRational(4))).toBe(false);
  });

  it("so sánh tính tương đương phương trình", () => {
    const transformed = parseLinearEquation("3x = 15")!;
    const wrong = parseLinearEquation("3x = 25")!;
    expect(equationsEquivalent(equation, transformed)).toBe(true);
    expect(equationsEquivalent(equation, wrong)).toBe(false);
  });

  it("giải phương trình dạng chuỗi", () => {
    expect(solveEquationText("3x + 5 = 20")).toBe("x = 5");
  });
});

describe("Kiểm tra bước giải (verifyStep)", () => {
  const question = "Giải phương trình: 3x + 5 = 20";

  it("PHÁT HIỆN lỗi chuyển vế (tiêu chí nghiệm thu)", () => {
    const result = verifyStep({
      stepContent: "3x = 20 + 5",
      questionText: question,
      previousStep: "3x + 5 = 20",
    });
    expect(result.status).toBe("unverified");
    expect(result.detail).toContain("KHÔNG giữ nguyên nghiệm");
  });

  it("XÁC NHẬN bước chuyển vế đúng (tiêu chí nghiệm thu)", () => {
    const result = verifyStep({
      stepContent: "3x = 20 - 5",
      questionText: question,
      previousStep: "3x + 5 = 20",
    });
    expect(result.status).toBe("verified");
  });

  it("kiểm tra thay nghiệm", () => {
    expect(verifyStep({ stepContent: "x = 5", questionText: question }).status).toBe("verified");
    expect(verifyStep({ stepContent: "x = 4", questionText: question }).status).toBe("unverified");
  });

  it("phát hiện sai phép tính", () => {
    expect(verifyStep({ stepContent: "20 - 5 = 16" }).status).toBe("unverified");
    expect(verifyStep({ stepContent: "20 - 5 = 15" }).status).toBe("verified");
  });

  it("không kết luận khi thiếu cơ sở (văn bản thường)", () => {
    const result = verifyStep({ stepContent: "Ta thấy vế trái là 3x" });
    expect(result.status).toBe("unverified");
  });

  it("kiểm tra đáp số cuối", () => {
    expect(verifyFinalAnswer({ questionText: question, finalAnswer: "x = 5" }).status).toBe("verified");
    expect(verifyFinalAnswer({ questionText: question, finalAnswer: "x = 6" }).status).toBe("unverified");
  });

  it("chấp nhận ký hiệu TƯƠNG ĐƯƠNG (20 + (-5)) — không chấm oan", () => {
    const result = verifyStep({
      stepContent: "3x = 20 + (-5)",
      questionText: question,
      previousStep: "3x + 5 = 20",
    });
    expect(result.status).toBe("verified");
  });

  it("kiểm tra bước NHIỀU DÒNG — chỉ ra đúng dòng sai", () => {
    const wrong = verifyStep({
      stepContent: "3x = 20 + 5\n3x = 25",
      questionText: question,
      previousStep: "3x + 5 = 20",
    });
    expect(wrong.status).toBe("unverified");

    const allRight = verifyStep({
      stepContent: "3x = 20 - 5\n3x = 15\nx = 15 : 3\nx = 5",
      questionText: question,
    });
    expect(allRight.status).toBe("verified");
  });
});
