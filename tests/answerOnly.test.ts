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
