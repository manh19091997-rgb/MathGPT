import { describe, expect, it } from "vitest";

import {
  evaluateArithmetic,
  parseLinear,
  parseLinearEquation,
  parseEquationLin,
  parseAnswerValues,
  solveLinearSystem,
  linEquationsEquivalent,
  meetsConditions,
  rToString,
  solveLinearEquation,
  equationsEquivalent,
  substituteAndCheck,
  makeRational,
} from "@/lib/math/parser";
import {
  verifyAnswerLine,
  verifySolution,
  verifyFinalAnswer,
  solveEquationText,
  firstWrongLine,
  verificationNotes,
  analyzeAnswerText,
  finalAnswerStated,
  hasUniqueSolution,
} from "@/lib/math/verify";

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

describe("Kiểm tra bước giải (verifySolution)", () => {
  const question = "Giải phương trình: 3x + 5 = 20";

  it("PHÁT HIỆN lỗi chuyển vế (tiêu chí nghiệm thu)", () => {
    const result = verifySolution({
      content: "3x = 20 + 5",
      questionText: question,
      previousContent: "3x + 5 = 20",
    });
    expect(result.status).toBe("unverified");
    expect(result.detail).toContain("KHÔNG giữ nguyên nghiệm");
  });

  it("XÁC NHẬN bước chuyển vế đúng (tiêu chí nghiệm thu)", () => {
    const result = verifySolution({
      content: "3x = 20 - 5",
      questionText: question,
      previousContent: "3x + 5 = 20",
    });
    expect(result.status).toBe("verified");
  });

  it("kiểm tra thay nghiệm", () => {
    expect(
      verifySolution({ content: "x = 5", questionText: question }).status,
    ).toBe("verified");
    expect(
      verifySolution({ content: "x = 4", questionText: question }).status,
    ).toBe("unverified");
  });

  it("phát hiện sai phép tính", () => {
    expect(verifySolution({ content: "20 - 5 = 16" }).status).toBe(
      "unverified",
    );
    expect(verifySolution({ content: "20 - 5 = 15" }).status).toBe("verified");
  });

  it("không kết luận khi thiếu cơ sở (văn bản thường)", () => {
    const result = verifySolution({ content: "Ta thấy vế trái là 3x" });
    expect(result.status).toBe("unverified");
  });

  it("kiểm tra đáp số cuối", () => {
    expect(
      verifyFinalAnswer({ questionText: question, finalAnswer: "x = 5" })
        .status,
    ).toBe("verified");
    expect(
      verifyFinalAnswer({ questionText: question, finalAnswer: "x = 6" })
        .status,
    ).toBe("unverified");
  });

  it("chấp nhận ký hiệu TƯƠNG ĐƯƠNG (20 + (-5)) — không chấm oan", () => {
    const result = verifySolution({
      content: "3x = 20 + (-5)",
      questionText: question,
      previousContent: "3x + 5 = 20",
    });
    expect(result.status).toBe("verified");
  });

  it("kiểm tra bước NHIỀU DÒNG — chỉ ra đúng dòng sai", () => {
    const wrong = verifySolution({
      content: "3x = 20 + 5\n3x = 25",
      questionText: question,
      previousContent: "3x + 5 = 20",
    });
    expect(wrong.status).toBe("unverified");

    const allRight = verifySolution({
      content: "3x = 20 - 5\n3x = 15\nx = 15 : 3\nx = 5",
      questionText: question,
    });
    expect(allRight.status).toBe("verified");
  });
});

describe("Đa ẩn và hệ 2 ẩn (ref)", () => {
  const eq1 = parseEquationLin("x + y = 600")!;
  const eq2 = parseEquationLin("1,1x + 1,2y = 685")!;

  it("phân tích phương trình nhiều ẩn", () => {
    expect(eq1).not.toBeNull();
    expect(eq2).not.toBeNull();
  });

  it("giải hệ 2 ẩn bằng số hữu tỉ — chính xác tuyệt đối", () => {
    const solved = solveLinearSystem([eq1, eq2]);
    expect(solved.sol).not.toBeNull();
    expect(rToString(solved.sol!.x)).toBe("350");
    expect(rToString(solved.sol!.y)).toBe("250");
  });

  it("phương trình tương đương khi hệ số tỉ lệ", () => {
    const a = parseEquationLin("2x + 4y = 10")!;
    const b = parseEquationLin("x + 2y = 5")!;
    const c = parseEquationLin("x + 2y = 6")!;
    expect(linEquationsEquivalent(a, b)).toBe(true);
    expect(linEquationsEquivalent(a, c)).toBe(false);
  });

  it("hệ vô nghiệm / vô số nghiệm", () => {
    const noSol = solveLinearSystem([
      parseEquationLin("x + y = 1")!,
      parseEquationLin("x + y = 2")!,
    ]);
    expect(noSol.sol).toBeNull();
    if (!noSol.sol) expect(noSol.reason).toBe("no_solution");

    const infSol = solveLinearSystem([
      parseEquationLin("x + y = 1")!,
      parseEquationLin("2x + 2y = 2")!,
    ]);
    expect(infSol.sol).toBeNull();
    if (!infSol.sol) expect(infSol.reason).toBe("infinite");
  });
});

describe("Bộ case A–H của ref (YÊU CẦU SỬA LỖI LÕI TOÁN)", () => {
  const original = "2(m+3-2y)-3y=m";

  it("A. nhận diện đúng biểu thức phân phối hợp lệ (chưa đủ cơ sở kết luận)", () => {
    const r = verifySolution({
      content: original,
      questionText: "Bài toán lời văn.",
    });
    expect(r.status).toBe("partial");
    expect(r.definiteError).toBe(false);
  });

  it("B. phát hiện SAI nhân phân phối: 2m+3-2y=m", () => {
    const r = verifySolution({
      content: "2m+3-2y=m",
      previousContent: original,
    });
    expect(r.status).toBe("unverified");
    expect(r.definiteError).toBe(true);
    expect(r.detail).toContain("KHÔNG giữ nguyên nghiệm");
  });

  it("C. phát hiện SAI hệ số của y: 2m+6-2y=m", () => {
    const r = verifySolution({
      content: "2m+6-2y=m",
      previousContent: original,
    });
    expect(r.definiteError).toBe(true);
  });

  it("D. XÁC NHẬN đúng nhưng chưa gộp: 2m+6-4y-3y=m", () => {
    const r = verifySolution({
      content: "2m+6-4y-3y=m",
      previousContent: original,
    });
    expect(r.status).toBe("verified");
  });

  it("E. XÁC NHẬN tương đương đã thu gọn: 2m+6-7y=m", () => {
    const r = verifySolution({
      content: "2m+6-7y=m",
      previousContent: original,
    });
    expect(r.status).toBe("verified");
  });

  it("F. đáp án cuối SAI → không được xác nhận", () => {
    const r = verifyFinalAnswer({
      questionText: "Giải phương trình: 3x + 5 = 20",
      finalAnswer: "x = 6",
    });
    expect(r.status).toBe("unverified");
    expect(r.definiteError).toBe(true);
  });

  it("G. đúng giá trị nhưng ĐẢO VỊ TRÍ x/y → phát hiện, không khen hoàn thành", () => {
    const q = "Hai tổ sản xuất: x + y = 600, 1,1x + 1,2y = 685";
    const swapped = verifyFinalAnswer({
      questionText: q,
      finalAnswer: "x = 250; y = 350",
    });
    expect(swapped.status).toBe("unverified");
    expect(swapped.definiteError).toBe(true);
    expect(swapped.detail).toContain("ĐẢO VỊ TRÍ");

    const correct = verifyFinalAnswer({
      questionText: q,
      finalAnswer: "x = 350; y = 250",
    });
    expect(correct.status).toBe("verified");
    expect(correct.definiteError).toBe(false);
  });
});

describe("Đáp án tự do và điều kiện nghiệm (ref)", () => {
  it("đọc đáp án có tên biến — chắc chắn", () => {
    const r = parseAnswerValues("x=350; y=250", ["x", "y"])!;
    expect(r.ambiguous).toBe(false);
    expect(rToString(r.values.x!)).toBe("350");
    expect(rToString(r.values.y!)).toBe("250");
  });

  it("chỉ có số, nhiều ẩn — ghép theo thứ tự nhưng ambiguous", () => {
    const r = parseAnswerValues("350 và 250", ["x", "y"])!;
    expect(r.ambiguous).toBe(true);
    expect(rToString(r.values.x!)).toBe("350");
  });

  it("không lẫn số thứ tự 'Tổ 1' vào số đáp án", () => {
    const r = parseAnswerValues("Tổ 1 làm 350, tổ 2 làm 250", ["x", "y"])!;
    expect(r.ambiguous).toBe(true);
    expect(rToString(r.values.x!)).toBe("350");
    expect(rToString(r.values.y!)).toBe("250");
  });

  it("thiếu số so với số ẩn → không bịa giá trị", () => {
    const r = parseAnswerValues("350", ["x", "y"])!;
    expect(r.ambiguous).toBe(true);
    expect(Object.keys(r.values)).toHaveLength(0);
  });

  it("điều kiện nghiệm: nguyên, dương, khoảng", () => {
    expect(
      meetsConditions(makeRational(5), { integer: true, positive: true }),
    ).toBe(true);
    expect(meetsConditions(makeRational(-3), { positive: true })).toBe(false);
    expect(meetsConditions(makeRational(5, 2), { integer: true })).toBe(false);
    expect(meetsConditions(makeRational(7), { min: 0, max: 9 })).toBe(true);
    expect(meetsConditions(makeRational(10), { min: 0, max: 9 })).toBe(false);
  });

  it("verifyFinalAnswer tôn trọng điều kiện của đề", () => {
    const bad = verifyFinalAnswer({
      questionText: "Giải phương trình: x + 3 = 0",
      finalAnswer: "x = -3",
      conditions: { x: { positive: true } },
    });
    expect(bad.status).toBe("unverified");
    expect(bad.definiteError).toBe(true);
    expect(bad.detail).toContain("điều kiện");

    const ok = verifyFinalAnswer({
      questionText: "Giải phương trình: 3x + 5 = 20",
      finalAnswer: "x = 5",
      conditions: { x: { positive: true, integer: true } },
    });
    expect(ok.status).toBe("verified");
  });
});

describe("Cờ definiteError — chốt chặn không string-match", () => {
  it("phép tính sai → definiteError true", () => {
    expect(verifySolution({ content: "20 - 5 = 16" }).definiteError).toBe(true);
  });

  it("phép tính đúng → definiteError false", () => {
    expect(verifySolution({ content: "20 - 5 = 15" }).definiteError).toBe(
      false,
    );
  });

  it("bước biến đổi sai → definiteError true", () => {
    const r = verifySolution({
      content: "3x = 20 + 5",
      questionText: "Giải phương trình: 3x + 5 = 20",
      previousContent: "3x + 5 = 20",
    });
    expect(r.definiteError).toBe(true);
  });

  it("thiếu cơ sở → definiteError false (không kết luận oan)", () => {
    expect(
      verifySolution({ content: "Ta thấy vế trái là 3x" }).definiteError,
    ).toBe(false);
  });
});

describe("verifyAnswerLine — chốt bài (Phase B)", () => {
  const q = "Giải phương trình: 3x + 5 = 20";

  it("bước là đáp án ĐÚNG → verified (ưu tiên verifyFinalAnswer)", () => {
    const r = verifyAnswerLine({ content: "x = 5", questionText: q });
    expect(r.status).toBe("verified");
    expect(r.definiteError).toBe(false);
  });

  it("bước là đáp án SAI → definiteError, không xác nhận hoàn thành", () => {
    const r = verifyAnswerLine({ content: "x = 6", questionText: q });
    expect(r.status).toBe("unverified");
    expect(r.definiteError).toBe(true);
  });

  it("bước biến đổi thường → rơi về verifySolution", () => {
    const r = verifyAnswerLine({
      content: "3x = 20 - 5",
      questionText: q,
      previousContent: "3x + 5 = 20",
    });
    expect(r.status).toBe("verified");
    expect(r.method).toBe("equation_transformation");
  });

  it("hệ 2 ẩn: đáp án đảo vị trí → definiteError với chỉ dẫn", () => {
    const sys = "Hai tổ sản xuất: x + y = 600, 1,1x + 1,2y = 685";
    const r = verifyAnswerLine({
      content: "x = 250; y = 350",
      questionText: sys,
    });
    expect(r.definiteError).toBe(true);
    expect(r.detail).toContain("ĐẢO VỊ TRÍ");
  });
});

describe("Chuỗi dấu đáp án — -5 / +-5 / -+5 đều là -5", () => {
  it("evaluateArithmetic gộp chuỗi dấu", () => {
    expect(rToString(evaluateArithmetic("-5")!)).toBe("-5");
    expect(rToString(evaluateArithmetic("+-5")!)).toBe("-5");
    expect(rToString(evaluateArithmetic("-+5")!)).toBe("-5");
    expect(rToString(evaluateArithmetic("++5")!)).toBe("5");
  });

  it("đáp án có tên biến: -+5 không bị đọc thành +5", () => {
    expect(rToString(parseAnswerValues("x = -+5", ["x"])!.values.x!)).toBe(
      "-5",
    );
    expect(rToString(parseAnswerValues("x = +-5", ["x"])!.values.x!)).toBe(
      "-5",
    );
    expect(rToString(parseAnswerValues("x = ++5", ["x"])!.values.x!)).toBe("5");
  });

  it("đáp án không tên: chuỗi dấu cũng gộp", () => {
    const r = parseAnswerValues("-+5 và 3", ["x", "y"])!;
    expect(rToString(r.values.x!)).toBe("-5");
    expect(rToString(r.values.y!)).toBe("3");
  });

  it("verifyFinalAnswer chấp nhận -+5 / +-5", () => {
    const q = "Giải phương trình x + 3 = -2";
    expect(
      verifyFinalAnswer({ questionText: q, finalAnswer: "-+5" }).status,
    ).toBe("verified");
    expect(
      verifyFinalAnswer({ questionText: q, finalAnswer: "+-5" }).status,
    ).toBe("verified");
  });
});

describe("Hệ 2 ẩn — bước khử ẩn không bị chấm oan", () => {
  const sys = "Hai phương trình x + 4y = 6 và x + 3y = 5";

  it("bước khử ẩn hợp lệ (y = 1) → verified, không definiteError", () => {
    const r = verifySolution({
      content: "y = 1",
      questionText: sys,
      previousContent: "x + 4y = 6",
    });
    expect(r.status).toBe("verified");
    expect(r.definiteError).toBe(false);
  });

  it("bước sai (y = 99) → definiteError", () => {
    const r = verifySolution({
      content: "y = 99",
      questionText: sys,
      previousContent: "x + 4y = 6",
    });
    expect(r.definiteError).toBe(true);
  });

  it("đề không phải hệ → vẫn bắt lỗi chuyển vế như cũ", () => {
    const r = verifySolution({
      content: "3x = 20 + 5",
      questionText: "Giải phương trình: 3x + 5 = 20",
      previousContent: "3x + 5 = 20",
    });
    expect(r.definiteError).toBe(true);
  });
});

describe("firstWrongLine — dừng chấm ở bước sai", () => {
  const q = "Giải phương trình: 3x + 5 = 20";

  it("chuỗi toàn đúng → null", () => {
    expect(firstWrongLine(["3x = 20 - 5", "3x = 15", "x = 5"], q)).toBeNull();
  });

  it("dòng 1 sai → báo ngay dòng đó", () => {
    const r = firstWrongLine(["3x = 20 + 5", "3x = 15", "x = 5"], q);
    expect(r).not.toBeNull();
    expect(r!.line).toBe("3x = 20 + 5");
    expect(r!.outcome.definiteError).toBe(true);
  });

  it("dòng giữa sai → chỉ báo đúng dòng đó", () => {
    const r = firstWrongLine(["3x = 20 - 5", "x = 99", "x = 5"], q);
    expect(r!.line).toBe("x = 99");
  });

  it("chưa kiểm chứng được → không dừng", () => {
    expect(firstWrongLine(["Ta thấy vế trái là 3x", "x = 5"], q)).toBeNull();
  });
});

describe("verificationNotes — dòng sự thật cho prompt chat", () => {
  const q = "Giải phương trình: 3x + 5 = 20";

  it("chỉ nêu bước có kết luận chắc chắn — đúng/sai, bỏ phần chưa kiểm chứng", () => {
    const notes = verificationNotes(
      ["3x = 20 - 5", "Ta thấy vế trái là 3x", "x = 99"],
      q,
    );
    expect(notes).toHaveLength(2);
    expect(notes[0]).toContain("Dòng 1: ĐÚNG");
    expect(notes[1]).toContain("Dòng 3: SAI");
  });

  it("chuỗi toàn đúng → chỉ dòng ĐÚNG", () => {
    const notes = verificationNotes(["3x = 20 - 5", "x = 5"], q);
    expect(notes.every((n) => n.includes("ĐÚNG"))).toBe(true);
  });
});

describe("analyzeAnswerText — tách dòng bài làm, chỉ ra dòng sai", () => {
  const q = "Giải phương trình: 3x + 5 = 20";

  it("bỏ dòng trống, giữ nguyên thứ tự", () => {
    const out = analyzeAnswerText("  3x = 20 - 5  \n\n\nx = 5", q);
    expect(out.lines).toEqual(["3x = 20 - 5", "x = 5"]);
    expect(out.errorLine).toBeNull();
  });

  it("dòng sai đầu tiên → errorLine đúng nội dung dòng đó", () => {
    const out = analyzeAnswerText("3x = 20 + 5\nx = 5", q);
    expect(out.errorLine).toBe("3x = 20 + 5");
    expect(out.verification.definiteError).toBe(true);
  });

  it("bài rỗng → không lỗi, trạng thái chưa kiểm chứng", () => {
    const out = analyzeAnswerText("   \n  ", q);
    expect(out.lines).toEqual([]);
    expect(out.errorLine).toBeNull();
    expect(out.verification.status).toBe("unverified");
    expect(out.verification.definiteError).toBe(false);
  });

  it("thế một ẩn từ dòng trước → không phán sai dòng thế, chỉ ra đúng dòng khai triển sai", () => {
    const word =
      "Cần trộn bao nhiêu gam dung dịch muối 10% với dung dịch muối 30% để được 400 gam dung dịch muối 15%?";
    const right = analyzeAnswerText(
      "x + y = 400\n0,1x + 0,3y = 60\n0,1(400 - y) + 0,3y = 60\n40 + 0,2y = 60",
      word,
    );
    expect(right.errorLine).toBeNull();
    const wrong = analyzeAnswerText(
      "x + y = 400\n0,1x + 0,3y = 60\n0,1(400 - y) + 0,3y = 60\n40 + 0,4y = 60",
      word,
    );
    expect(wrong.errorLine).toBe("40 + 0,4y = 60");
  });

  it("dòng thế ẩn sai → máy bắt đúng dòng thế", () => {
    const word =
      "Cần trộn bao nhiêu gam dung dịch muối 10% với dung dịch muối 30% để được 400 gam dung dịch muối 15%?";
    const out = analyzeAnswerText(
      "x + y = 400\n0,1x + 0,3y = 60\n0,1(400 - y) + 0,3y = 50",
      word,
    );
    expect(out.errorLine).toBe("0,1(400 - y) + 0,3y = 50");
    expect(out.verification.method).toBe("substitution");
  });

  it("khử ẩn bằng cách cộng hai phương trình đã lập → đúng; sai → bắt", () => {
    const word =
      "Tìm hai số biết tổng của chúng bằng 59 và ba lần số thứ nhất hơn hai lần số thứ hai là 7.";
    const right = analyzeAnswerText("x + y = 59\n3x - 2y = 7\n5x = 125", word);
    expect(right.errorLine).toBeNull();
    const wrong = analyzeAnswerText("x + y = 59\n3x - 2y = 7\n5x = 120", word);
    expect(wrong.errorLine).toBe("5x = 120");
  });

  it("đổi tập ẩn nhưng không có phương trình nào để thế → chưa đủ cơ sở, không phán sai", () => {
    const r = verifySolution({
      content: "0,2y = 20",
      previousContent: "0,1x + 0,3y = 60",
    });
    expect(r.definiteError).toBe(false);
    expect(r.status).toBe("partial");
  });

  it("hệ 2 ẩn làm đúng → KHÔNG bị dòng trung gian phán oan", () => {
    const sys =
      "Giải hệ: $$\\begin{cases} 3x + 2y = 6 \\\\ 2x - 2y = 14 \\end{cases}$$";
    const out = analyzeAnswerText(
      "3x + 2y = 6\n2x - 2y = 14\n5x = 20\nx = 4\ny = -3",
      sys,
    );
    expect(out.errorLine).toBeNull();
    expect(out.verification.definiteError).toBe(false);
    expect(out.verification.status).toBe("verified");
  });

  it("dòng trung gian KHÔNG được chấm theo tiêu chí 'đáp án của hệ'", () => {
    const sys =
      "Giải hệ: $$\\begin{cases} 3x + 2y = 6 \\\\ 2x - 2y = 14 \\end{cases}$$";
    const mid = verifyAnswerLine({
      content: "5x = 20",
      questionText: sys,
      isFinalLine: false,
    });
    expect(mid.definiteError).toBe(false);
  });
});

describe("parseAnswerValues — vế phải còn phép tính không phải đáp án", () => {
  it("x = 7 + y không bị đọc thành x = 7", () => {
    const r = parseAnswerValues("x = 7 + y", ["x", "y"]);
    expect(r?.values.x).toBeUndefined();
  });

  it("chuỗi x = 7 - 3 = 4 lấy giá trị cuối", () => {
    const r = parseAnswerValues("x = 7 - 3 = 4", ["x"]);
    expect(r?.values.x && rToString(r.values.x)).toBe("4");
  });

  it("x = 25/3 + 1 không bị cắt thành x = 2 hay x = 25/3", () => {
    const r = parseAnswerValues("x = 25/3 + 1", ["x"]);
    expect(r?.values.x).toBeUndefined();
  });

  it("đáp án thường vẫn đọc đúng", () => {
    const r = parseAnswerValues("x = 4, y = -3 (thỏa mãn)", ["x", "y"]);
    expect(rToString(r!.values.x)).toBe("4");
    expect(rToString(r!.values.y)).toBe("-3");
    expect(rToString(parseAnswerValues("x = 25/3", ["x"])!.values.x)).toBe(
      "25/3",
    );
  });

  it("hệ giải bằng phép thế → không bị phán sai", () => {
    const sys =
      "Giải hệ: $$\\begin{cases} 3x + 2y = 6 \\\\ 2x - 2y = 14 \\end{cases}$$";
    const out = analyzeAnswerText(
      "x = 7 + y\n3(7 + y) + 2y = 6\n21 + 5y = 6\n5y = -15\ny = -3\nx = 7 - 3 = 4",
      sys,
    );
    expect(out.errorLine).toBeNull();
    expect(out.verification.definiteError).toBe(false);
  });

  it("chuỗi tính sai ở cuối vẫn bị bắt", () => {
    const sys =
      "Giải hệ: $$\\begin{cases} 3x + 2y = 6 \\\\ 2x - 2y = 14 \\end{cases}$$";
    const out = analyzeAnswerText("5y = -15\ny = -3\nx = 7 - 3 = 5", sys);
    expect(out.verification.definiteError).toBe(true);
  });
});

describe("Bài toán đố tự lập hệ — dòng 2 ẩn không bị phán oan", () => {
  const q = "Tổng của hai số là 10, hiệu của chúng là 4. Tìm hai số đó.";

  it("liệt kê phương trình thứ hai của hệ tự lập → không definiteError", () => {
    const out = analyzeAnswerText(
      "Gọi số lớn là a, số bé là b\na + b = 10\na - b = 4\n2a = 14\na = 7\nb = 3\nVậy hai số là 7 và 3",
      q,
    );
    expect(out.errorLine).toBeNull();
    expect(out.verification.definiteError).toBe(false);
  });

  it("phương trình một ẩn vẫn bắt lỗi chuyển vế", () => {
    const out = analyzeAnswerText("3x + 5 = 20\n3x = 25", "Tìm x");
    expect(out.errorLine).toBe("3x = 25");
  });
});

describe("finalAnswerStated — dòng cuối có nêu đáp số không", () => {
  const sys =
    "Giải hệ: $$\\begin{cases} 3x + 2y = 6 \\\\ 2x - 2y = 14 \\end{cases}$$";
  const lin = "Giải phương trình: 3x + 5 = 20";

  it("phương trình một ẩn", () => {
    expect(finalAnswerStated("x = 5", lin)).toBe(true);
    expect(finalAnswerStated("Vậy phương trình có nghiệm x = 5", lin)).toBe(
      true,
    );
    expect(finalAnswerStated("3x = 15", lin)).toBe(false);
    expect(finalAnswerStated("x = 15 : 3", lin)).toBe(false);
  });

  it("hệ phương trình", () => {
    expect(finalAnswerStated("Vậy x = 4, y = -3", sys)).toBe(true);
    expect(finalAnswerStated("y = -3", sys)).toBe(false);
  });

  it("dạng code không giải được → null (để AI xét)", () => {
    expect(
      finalAnswerStated(
        "A = 4",
        "Rút gọn biểu thức: $A = (x + 2)^2 - x(x + 4)$",
      ),
    ).toBeNull();
    expect(
      finalAnswerStated("Vậy x = 3", "Giải phương trình: $x^2 - 5x + 6 = 0$"),
    ).toBeNull();
    expect(
      finalAnswerStated(
        "Vậy số cần tìm là 5",
        "Tìm một số, biết nhân 3 rồi cộng 5 thì được 20.",
      ),
    ).toBeNull();
    expect(
      finalAnswerStated(
        "Vậy BC = 5 cm",
        "Cho tam giác ABC vuông tại A có AB = 3 cm, AC = 4 cm. Tính BC.",
      ),
    ).toBeNull();
  });
});

describe("hasUniqueSolution — chặn đáp án 'vô nghiệm' sai", () => {
  it("phương trình bậc nhất / hệ có nghiệm duy nhất", () => {
    expect(hasUniqueSolution("Giải phương trình: 3x + 5 = 20")).toBe(true);
    expect(hasUniqueSolution("Hai phương trình x + 4y = 6 và x + 3y = 5")).toBe(
      true,
    );
  });

  it("vô nghiệm thật hoặc không giải được → false", () => {
    expect(hasUniqueSolution("Giải phương trình: 2x + 1 = 2x + 3")).toBe(false);
    expect(hasUniqueSolution("Giải phương trình: $x^2 + 1 = 0$")).toBe(false);
    expect(hasUniqueSolution("Tính BC")).toBe(false);
  });
});

describe("cách viết thật của học sinh", () => {
  it("giải gọn một dòng bằng chuỗi = và chữ 'nên'", () => {
    const q = "Giải phương trình: 3x + 5 = 20";
    expect(
      analyzeAnswerText("3x = 20 - 5 = 15 nên x = 5", q).verification.status,
    ).toBe("verified");
    expect(
      analyzeAnswerText("3x = 20 + 5 = 25 nên x = 5", q).verification
        .definiteError,
    ).toBe(true);
  });

  it("chuỗi = với vế trái là tên (Δ, x1) không bị đọc thành phương trình", () => {
    const work = [
      "Δ = 25 - 24 = 1",
      "x1 = (5 + 1)/2 = 3",
      "x2 = (5 - 1)/2 = 2",
      "Vậy phương trình có hai nghiệm x = 2; x = 3",
    ].join("\n");
    expect(
      analyzeAnswerText(work, "Giải phương trình: $x^2 - 5x + 6 = 0$")
        .verification.definiteError,
    ).toBe(false);
  });

  const sys =
    "Giải hệ phương trình sau bằng phương pháp cộng đại số: 3x + 2y = 6 và 2x - 2y = 14";

  it("tiền tố Bước n: không cản kiểm chứng", () => {
    const r = analyzeAnswerText(
      "Bước 1: 3x + 5 = 20\nBước 2: 3x = 25\nBước 3: x = 8.33",
      "Giải phương trình: $3x + 5 = 20$",
    );
    expect(r.verification.definiteError).toBe(true);
    expect(r.errorLine).toBe("Bước 2: 3x = 25");
  });

  it("đề là hệ: dòng x = 3 sai nghiệm bị bắt", () => {
    const r = analyzeAnswerText("3x + 2y = 6\n5x = 20\nx = 3", sys);
    expect(r.errorLine).toBe("x = 3");
  });

  it("dấu chấm giữa hai số đọc là phép nhân khi cách đọc thập phân sai", () => {
    const r = analyzeAnswerText(
      "2x = 13 - 5\nx = 8 : 2\nx = 2.2",
      "Giải phương trình: 2x + 5 = 13",
    );
    expect(r.verification.definiteError).toBe(false);
    expect(
      analyzeAnswerText("2x = 8\nx = 2.5", "Giải phương trình: 2x + 5 = 13")
        .verification.definiteError,
    ).toBe(true);
  });
});
