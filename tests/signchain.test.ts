import { describe, expect, it } from "vitest";

import {
  evaluateArithmetic,
  linEquationsEquivalent,
  parseAnswerValues,
  parseEquationLin,
  rToString,
} from "@/lib/math/parser";
import {
  analyzeAnswerText,
  verifyAnswerLine,
  verifyFinalAnswer,
} from "@/lib/math/verify";
import { leaks, leaksIntermediate } from "@/lib/ai/leak";

const sysProblem = "Giải hệ: 3x + 2y = 6; 2x - 2y = 14";

/**
 * Quét toàn bộ chuỗi dấu qua MỌI đường chấm:
 * evaluateArithmetic → parseAnswerValues → parseEquationLin →
 * verifyFinalAnswer → verifyAnswerLine → analyzeAnswerText → leak guard.
 * Mục tiêu: -5 = +-5 = -+5 = - (+5) = + (-5) và 20 = --20 ở mọi tầng.
 */

describe("Chuỗi dấu toàn tầng — evaluateArithmetic", () => {
  const cases: Array<[string, string]> = [
    ["20", "20"],
    ["--20", "20"],
    ["+-20", "-20"],
    ["-+20", "-20"],
    ["- (-20)", "20"],
    ["-(-20)", "20"],
    ["+ (-20)", "-20"],
    ["+(-20)", "-20"],
    ["- (+20)", "-20"],
    ["-(+20)", "-20"],
    ["---20", "-20"],
    ["-5", "-5"],
    ["+-5", "-5"],
    ["-+5", "-5"],
    ["- (+5)", "-5"],
    ["+ (-5)", "-5"],
    ["- (-5)", "5"],
  ];
  for (const [input, want] of cases) {
    it(`${JSON.stringify(input)} = ${want}`, () => {
      expect(rToString(evaluateArithmetic(input)!)).toBe(want);
    });
  }
});

describe("Chuỗi dấu toàn tầng — parseAnswerValues", () => {
  const cases: Array<[string, string, string]> = [
    ["x = 20", "20", "-"],
    ["x = --20", "20", "-"],
    ["x = +-20", "-20", "-"],
    ["x = -+20", "-20", "-"],
    ["x = - (-20)", "20", "-"],
    ["x = +(-20)", "-20", "-"],
    ["x = - (+5)", "-5", "-"],
    ["x = + (-5)", "-5", "-"],
    ["x = 20, y = -3", "20", "-3"],
    ["x = --20, y = -3", "20", "-3"],
    ["20, -3", "20", "-3"],
    ["--20, -3", "20", "-3"],
    ["x = 20; y = -3", "20", "-3"],
  ];
  for (const [input, wantX, wantY] of cases) {
    it(`${JSON.stringify(input)} → x=${wantX} y=${wantY}`, () => {
      const p = parseAnswerValues(input, ["x", "y"]);
      expect(p).not.toBeNull();
      expect(p!.values.x ? rToString(p!.values.x) : "-").toBe(wantX);
      expect(p!.values.y ? rToString(p!.values.y) : "-").toBe(wantY);
    });
  }

  it("phương trình trung gian KHÔNG bị đọc thành đáp án", () => {
    for (const mid of ["5x = 20", "5x = --20", "5x = +-20", "2x = 8"]) {
      const p = parseAnswerValues(mid, ["x", "y"]);
      const fakeComplete =
        p !== null &&
        p.values.x !== undefined &&
        p.values.y !== undefined &&
        p.ambiguous === false;
      expect(fakeComplete, `${mid} không được tạo đáp án giả`).toBe(false);
    }
  });
});

describe("Chuỗi dấu toàn tầng — phương trình tương đương", () => {
  const pairs: Array<[string, string, boolean]> = [
    ["5x = 20", "5x = --20", true],
    ["5x = 20", "5x = +-20", false],
    ["5x = -20", "5x = +-20", true],
    ["5x = 20", "5x = - (-20)", true],
    ["x = -5", "x = +-5", true],
    ["x = -5", "x = -+5", true],
    ["x = -5", "x = - (+5)", true],
    ["x = -5", "x = + (-5)", true],
    ["x = 5", "x = - (-5)", true],
  ];
  for (const [a, b, want] of pairs) {
    it(`${a} ≡ ${b} = ${want}`, () => {
      const la = parseEquationLin(a);
      const lb = parseEquationLin(b);
      expect(la).not.toBeNull();
      expect(lb).not.toBeNull();
      expect(linEquationsEquivalent(la!, lb!)).toBe(want);
    });
  }
});

describe("Chuỗi dấu toàn tầng — verifyFinalAnswer", () => {
  const q = "Giải phương trình: x + 3 = -2";
  const cases: Array<[string, boolean]> = [
    ["x = -5", true],
    ["x = +-5", true],
    ["x = -+5", true],
    ["x = - (+5)", true],
    ["x = + (-5)", true],
    ["x = - (-5)", false],
    ["x = 5", false],
  ];
  for (const [ans, want] of cases) {
    it(`${ans} → verified=${want}`, () => {
      const r = verifyFinalAnswer({ questionText: q, finalAnswer: ans });
      expect(r.status === "verified").toBe(want);
    });
  }

  const sys = "Giải hệ: 3x + 2y = 6; 2x - 2y = 14";
  const sysCases: Array<[string, boolean]> = [
    ["x = 4, y = -3", true],
    ["x = --4, y = -3", true],
    ["4, -3", true],
    ["x = 4; y = -3", true],
    ["x = -4, y = -3", false],
    ["x = 4, y = 3", false],
  ];
  for (const [ans, want] of sysCases) {
    it(`hệ: ${ans} → verified=${want}`, () => {
      const r = verifyFinalAnswer({ questionText: sys, finalAnswer: ans });
      expect(r.status === "verified").toBe(want);
    });
  }
});

describe("Chuỗi dấu toàn tầng — dòng trung gian của hệ không bị phán oan", () => {
  const sys = "Giải hệ: 3x + 2y = 6; 2x - 2y = 14";
  const prev = "3x + 2y + 2x - 2y = 6 + 14";

  const cases: Array<[string, boolean]> = [
    ["5x = 20", false],
    ["5x = --20", false],
    ["5x = +-20", true],
    ["5x = -+20", true],
  ];
  for (const [line, wantDefinite] of cases) {
    it(`${line} → definiteError=${wantDefinite}, không lộ đáp án`, () => {
      const r = verifyAnswerLine({
        content: line,
        questionText: sys,
        previousContent: prev,
        isFinalLine: true,
      });
      expect(r.definiteError).toBe(wantDefinite);
      expect(r.detail).not.toContain("Đáp án đúng là");
    });

    it(`analyzeAnswerText 2 dòng + ${line} → definiteError=${wantDefinite}`, () => {
      const out = analyzeAnswerText(`${prev}\n${line}`, sys);
      expect(out.verification.definiteError).toBe(wantDefinite);
      expect(out.verification.detail).not.toContain("Đáp án đúng là");
    });
  }

  it("chuỗi 5 dòng làm đúng vẫn verified", () => {
    const out = analyzeAnswerText(
      "3x + 2y = 6\n2x - 2y = 14\n5x = 20\nx = 4\ny = -3",
      "Giải hệ: $$\\begin{cases} 3x + 2y = 6 \\\\ 2x - 2y = 14 \\end{cases}$$",
    );
    expect(out.errorLine).toBeNull();
    expect(out.verification.definiteError).toBe(false);
    expect(out.verification.status).toBe("verified");
  });

  const oneLine: Array<[string, boolean]> = [
    ["5x = +20", false],
    ["5x = 20", false],
    ["5x = -20", true],
  ];
  for (const [line, wantDefinite] of oneLine) {
    it(`1 dòng duy nhất ${line} → definiteError=${wantDefinite}, không lộ đáp án`, () => {
      const out = analyzeAnswerText(line, sys);
      expect(out.verification.definiteError).toBe(wantDefinite);
      expect(out.verification.detail).not.toContain("Đáp án đúng là");
    });
  }

  it("1 dòng 'x = 4' (hệ, thiếu y) vẫn unverified — không phán oan, không khen xong", () => {
    const out = analyzeAnswerText("x = 4", sys);
    expect(out.verification.definiteError).toBe(false);
    expect(out.verification.status).not.toBe("verified");
  });

  it("1 dòng '5x = +20' được verified (không rơi vào guard thiếu đáp án)", () => {
    const out = analyzeAnswerText("5x = +20", sys);
    expect(out.verification.status).toBe("verified");
    expect(out.verification.definiteError).toBe(false);
  });
});

describe("Chuỗi dấu toàn tầng — leak guard", () => {
  const ctx = {
    expectedAnswer: "x = -5",
    referenceSolution: "Chuyển vế: x = -2 - 3 = -5",
    problem: "Giải phương trình x + 3 = -2",
    studentWork: ["x = 4"],
  };

  for (const reply of [
    "Đáp số là -5 nhé.",
    "Đáp số là +-5 nhé.",
    "Đáp số là -+5 nhé.",
    "x = - (+5) đúng rồi.",
  ]) {
    it(`leaks chặn ${JSON.stringify(reply)}`, () => {
      expect(leaks(reply, ctx)).toBe(true);
    });
  }

  it("leaks KHÔNG chặn khi học sinh đã tự viết số đó", () => {
    expect(leaks("Em đã viết -5.", { ...ctx, studentWork: ["x = -5"] })).toBe(
      false,
    );
  });

  it("leaksIntermediate chặn '5x = 20' khi 20 chưa có trong bài làm", () => {
    const mid = {
      expectedAnswer: "x = 4, y = -3",
      referenceSolution: "Cộng hai phương trình: 5x = 20, x = 4.",
      problem: sysProblem,
      studentWork: ["3x + 2y + 2x - 2y = 6 + 14"],
    };
    expect(leaksIntermediate("Vậy là 5x = 20 nhé.", mid)).toBe(true);
    expect(
      leaksIntermediate("Hãy kiểm tra lại 5x = --20 em nhé.", {
        ...mid,
        studentWork: ["3x + 2y + 2x - 2y = 6 + 14", "5x = --20"],
      }),
    ).toBe(false);
  });
});

