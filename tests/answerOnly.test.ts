import { describe, expect, it } from "vitest";

import {
  applyAnswerOnlyFeedback,
  applyMissingConclusion,
  isAnswerOnlyWork,
} from "@/lib/ai/feedback";
import type { VerificationOutcome } from "@/lib/math/verify";
import { makeFeedback } from "./helpers/feedback";

const verified: VerificationOutcome = {
  method: "system_substitution",
  status: "verified",
  definiteError: false,
  detail:
    "Thay (x = 4, y = -3) vào hệ: cả hai phương trình thỏa — nghiệm đúng.",
};

describe("isAnswerOnlyWork — nhận diện chỉ đáp án, không lời giải", () => {
  it("1 dòng đáp án", () => {
    expect(isAnswerOnlyWork(["x = 4, y = -3"])).toBe(true);
    expect(isAnswerOnlyWork(["x = -+5"])).toBe(true);
  });

  it("đáp án tách nhiều dòng", () => {
    expect(isAnswerOnlyWork(["x = 4", "y = -3"])).toBe(true);
  });

  it("có dòng phương trình trung gian → không phải chỉ-đáp-án", () => {
    expect(isAnswerOnlyWork(["5x = +20"])).toBe(false);
    expect(
      isAnswerOnlyWork(["3x + 2y + 2x - 2y = 6 + 14", "x = 4, y = -3"]),
    ).toBe(false);
    expect(isAnswerOnlyWork(["5x = 20", "x = 4", "y = -3"])).toBe(false);
  });

  it("dòng văn bản hoặc thiếu '=' → không phải", () => {
    expect(isAnswerOnlyWork(["Cộng hai phương trình"])).toBe(false);
    expect(isAnswerOnlyWork([])).toBe(false);
  });

  it("vế trái là biến trần, có hoặc không có nhãn → chỉ-đáp-án", () => {
    expect(isAnswerOnlyWork(["Nghiệm: x = 4"])).toBe(true);
    expect(isAnswerOnlyWork(["Vậy đáp số là x = 4, y = -3"])).toBe(true);
  });

  it("vế trái có hệ số hoặc phép tính → không phải", () => {
    expect(isAnswerOnlyWork(["2x = 8"])).toBe(false);
    expect(isAnswerOnlyWork(["x + 3 = 8"])).toBe(false);
    expect(
      isAnswerOnlyWork(["Cộng hai phương trình được 5x = 20", "x = 4"]),
    ).toBe(false);
  });
});

describe("applyAnswerOnlyFeedback — đáp án đúng nhưng thiếu lời giải", () => {
  it("verified + chỉ đáp án → PARTIALLY + INCOMPLETE + yêu cầu bổ sung lời giải", () => {
    const result = applyAnswerOnlyFeedback(
      makeFeedback({ stepStatus: "CORRECT", verificationStatus: "verified" }),
      verified,
      ["x = 4, y = +-3"],
    );
    expect(result.stepStatus).toBe("PARTIALLY_CORRECT");
    expect(result.errorKind).toBe("INCOMPLETE");
    expect(result.comment).toContain("đúng");
    expect(result.comment).toContain("lời giải");
    expect(result.guidingQuestion).not.toBeNull();
    expect(result.errorLine).toBeNull();
    expect(result.errorLocation).toBeNull();
    expect(result.verificationStatus).toBe("verified");
  });

  it("có lời giải rồi → giữ nguyên đánh giá", () => {
    const input = makeFeedback({
      stepStatus: "CORRECT",
      comment: "Bài làm của em đúng rồi nhé!",
    });
    const result = applyAnswerOnlyFeedback(input, verified, [
      "3x + 2y + 2x - 2y = 6 + 14",
      "5x = 20",
      "x = 4",
      "y = -3",
    ]);
    expect(result).toEqual(input);
  });

  it("AI đã trả INCOMPLETE → giữ nguyên comment của AI", () => {
    const input = makeFeedback({
      stepStatus: "PARTIALLY_CORRECT",
      errorKind: "INCOMPLETE",
      comment: "Em viết thêm các bước giúp thầy/cô nhé.",
      guidingQuestion: "Bước đầu tiên em làm gì?",
    });
    const result = applyAnswerOnlyFeedback(input, verified, ["x = 4, y = -3"]);
    expect(result).toEqual(input);
  });

  it("verification chưa verified → giữ nguyên", () => {
    const input = makeFeedback({ stepStatus: "CORRECT" });
    const result = applyAnswerOnlyFeedback(
      input,
      { ...verified, status: "unverified" },
      ["x = 4, y = -3"],
    );
    expect(result).toEqual(input);
  });

  it("5x = +20 (phương trình, không phải đáp án) → giữ nguyên", () => {
    const input = makeFeedback({ stepStatus: "CORRECT" });
    const result = applyAnswerOnlyFeedback(input, verified, ["5x = +20"]);
    expect(result).toEqual(input);
  });
});

describe("isAnswerOnlyWork — vế phải còn phép tính là bước giải", () => {
  it("x = -2 - 3 là bước tính, không phải chỉ đáp án", () => {
    expect(isAnswerOnlyWork(["x = -2 - 3", "x = -+5"])).toBe(false);
    expect(isAnswerOnlyWork(["x = 15 : 3", "x = 5"])).toBe(false);
    expect(isAnswerOnlyWork(["x = 7 - 3 = 4"])).toBe(false);
  });

  it("đáp số dạng phân số, chuỗi dấu vẫn là chỉ đáp án", () => {
    expect(isAnswerOnlyWork(["x = 25/3"])).toBe(true);
    expect(isAnswerOnlyWork(["x = +-5"])).toBe(true);
    expect(isAnswerOnlyWork(["x = 4; y = -3"])).toBe(true);
  });
});

describe("applyMissingConclusion — hệ đúng nhưng thiếu dòng kết luận", () => {
  const sys =
    "Giải hệ: $$\\begin{cases} 3x + 2y = 6 \\\\ 2x - 2y = 14 \\end{cases}$$";
  const correct = makeFeedback({
    stepStatus: "CORRECT",
    comment: "Bài làm của em đúng rồi nhé!",
    verificationStatus: "verified",
  });
  const steps = ["5x = 20", "x = 4", "12 + 2y = 6", "2y = -6", "y = -3"];

  it("dòng cuối chỉ có một ẩn → PARTIALLY + INCOMPLETE, không nêu số", () => {
    const result = applyMissingConclusion(correct, verified, steps, sys);
    expect(result.stepStatus).toBe("PARTIALLY_CORRECT");
    expect(result.errorKind).toBe("INCOMPLETE");
    expect(result.comment).toMatch(/kết luận/);
    expect(result.comment).not.toMatch(/-3|4/);
    expect(result.guidingQuestion).not.toBeNull();
  });

  it("có dòng kết luận đủ hai ẩn → giữ nguyên", () => {
    for (const last of [
      "Vậy x = 4, y = -3",
      "Vậy hệ có nghiệm (x; y) = (4; -3)",
    ]) {
      expect(
        applyMissingConclusion(correct, verified, [...steps, last], sys),
      ).toBe(correct);
    }
  });

  it("đề không phải hệ hoặc chưa kiểm chứng đúng → giữ nguyên", () => {
    expect(
      applyMissingConclusion(
        correct,
        verified,
        ["3x = 15", "x = 5"],
        "Giải phương trình: 3x + 5 = 20",
      ),
    ).toBe(correct);
    const unverified = { ...verified, status: "unverified" as const };
    expect(applyMissingConclusion(correct, unverified, steps, sys)).toBe(
      correct,
    );
  });

  it("AI đã chấm INCOMPLETE → giữ nhận xét của AI", () => {
    const ai = makeFeedback({
      stepStatus: "PARTIALLY_CORRECT",
      errorKind: "INCOMPLETE",
    });
    expect(applyMissingConclusion(ai, verified, steps, sys)).toBe(ai);
  });
});

describe("applyMissingConclusion — phương trình một ẩn", () => {
  const lin = "Giải phương trình: 3x + 5 = 20";
  const correct = makeFeedback({
    stepStatus: "CORRECT",
    comment: "Bài làm của em đúng rồi nhé!",
    verificationStatus: "verified",
  });

  it("dừng ở 3x = 15 → thiếu kết luận", () => {
    const result = applyMissingConclusion(
      correct,
      verified,
      ["3x = 20 - 5", "3x = 15"],
      lin,
    );
    expect(result.errorKind).toBe("INCOMPLETE");
    expect(result.comment).toMatch(/phương trình/);
  });

  it("kết thúc bằng x = 5 hoặc câu Vậy → giữ nguyên", () => {
    expect(
      applyMissingConclusion(correct, verified, ["3x = 15", "x = 5"], lin),
    ).toBe(correct);
    expect(
      applyMissingConclusion(
        correct,
        verified,
        ["3x = 15", "Vậy phương trình có nghiệm x = 5"],
        lin,
      ),
    ).toBe(correct);
  });

  it("dạng code không giải được (rút gọn, hình học) → để AI xét", () => {
    expect(
      applyMissingConclusion(
        correct,
        verified,
        ["A = x^2 + 4x + 4 - x^2 - 4x"],
        "Rút gọn biểu thức: $A = (x + 2)^2 - x(x + 4)$",
      ),
    ).toBe(correct);
  });
});

describe("applyMissingConclusion — bài toán đố dừng ở giá trị ẩn", () => {
  const q = "Tìm một số, biết nhân số đó với 3 rồi cộng 5 thì được 20.";
  const unverified = { ...verified, status: "partial" as const };
  const correct = makeFeedback({ stepStatus: "CORRECT", comment: "Đúng rồi!" });
  const steps = ["Gọi số cần tìm là x", "3x + 5 = 20", "3x = 15"];

  it("AI chấm đúng nhưng dòng cuối chỉ là x = 5 → thiếu câu trả lời", () => {
    const result = applyMissingConclusion(
      correct,
      unverified,
      [...steps, "x = 5"],
      q,
    );
    expect(result.errorKind).toBe("INCOMPLETE");
    expect(result.comment).toMatch(/kết luận/);
    expect(result.comment).not.toMatch(/5/);
  });

  it("có câu Vậy → giữ nguyên", () => {
    expect(
      applyMissingConclusion(
        correct,
        unverified,
        [...steps, "x = 5", "Vậy số cần tìm là 5"],
        q,
      ),
    ).toBe(correct);
  });

  it("AI đã chấm sai → không ghi đè", () => {
    const wrong = makeFeedback({
      stepStatus: "INCORRECT",
      errorKind: "ALGEBRA_ERROR",
    });
    expect(
      applyMissingConclusion(wrong, unverified, [...steps, "x = 5"], q),
    ).toBe(wrong);
  });
});

describe("applyMissingConclusion — hệ nhảy cóc, chưa tìm từng ẩn", () => {
  const sys =
    "Giải hệ: $$\\begin{cases} 3x + 2y = 6 \\\\ 2x - 2y = 14 \\end{cases}$$";
  const correct = makeFeedback({
    stepStatus: "CORRECT",
    verificationStatus: "verified",
  });

  it("5x = 20 rồi đáp án cả hai ẩn → thiếu bước tìm y", () => {
    const result = applyMissingConclusion(
      correct,
      verified,
      ["5x = 20", "x = 4, y = -3"],
      sys,
    );
    expect(result.errorKind).toBe("INCOMPLETE");
    expect(result.comment).not.toMatch(/-3|4/);
  });

  it("có bước tìm y → giữ nguyên", () => {
    expect(
      applyMissingConclusion(
        correct,
        verified,
        ["5x = 20", "x = 4", "12 + 2y = 6", "Vậy x = 4, y = -3"],
        sys,
      ),
    ).toBe(correct);
  });
});

describe("applyMissingConclusion — chứng minh thiếu câu kết luận", () => {
  const q =
    "Cho tam giác ABC cân tại A, M là trung điểm của BC. Chứng minh AM vuông góc với BC.";
  const partial = { ...verified, status: "partial" as const };
  const correct = makeFeedback({ stepStatus: "CORRECT", comment: "Đúng rồi!" });
  const steps = ["Do đó ΔABM = ΔACM (c.c.c)", "Nên góc AMB = góc AMC = 90°"];

  it("dừng ở bước suy luận → thiếu kết luận", () => {
    const result = applyMissingConclusion(correct, partial, steps, q);
    expect(result.errorKind).toBe("INCOMPLETE");
    expect(result.comment).toMatch(/chứng minh/);
  });

  it("có dòng kết luận → giữ nguyên", () => {
    for (const last of ["Vậy AM ⊥ BC", "AM ⊥ BC (đpcm)", "Suy ra AM vuông góc với BC", "Do đó AM vuông góc BC"]) {
      expect(applyMissingConclusion(correct, partial, [...steps, last], q)).toBe(
        correct,
      );
    }
  });
});
