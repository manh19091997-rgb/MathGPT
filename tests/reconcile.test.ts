import { describe, expect, it } from "vitest";

import {
  ensureExplanationLines,
  reconcileFeedback,
} from "@/lib/ai/feedback";
import { makeFeedback } from "./helpers/feedback";

/**
 * Kiểm thử chốt chặn an toàn: kết quả kiểm chứng toán học LUÔN
 * thắng đánh giá của AI — AI không được chấm oan học sinh làm đúng
 * (vấn đề phát hiện qua phản hồi thực tế).
 */

const verified = {
  method: "equation_transformation" as const,
  status: "verified" as const,
  definiteError: false,
  detail: "Phần biến đổi giữ nguyên nghiệm so với đề bài — hợp lệ.",
};

const definiteError = {
  method: "equation_transformation" as const,
  status: "unverified" as const,
  definiteError: true,
  detail: "Phần biến đổi KHÔNG giữ nguyên nghiệm so với đề bài.",
};

describe("Chốt chặn: kiểm chứng toán học thắng AI", () => {
  it("không cho phép AI chấm SAI bước mà kiểm chứng xác nhận ĐÚNG", () => {
    const aiSaidWrong = makeFeedback({
      stepStatus: "INCORRECT",
      errorKind: "FORMULA_ERROR",
      comment: "Bước chuyển vế của em chưa chính xác.",
    });
    const result = reconcileFeedback(aiSaidWrong, verified);
    expect(result.stepStatus).toBe("CORRECT");
    expect(result.errorKind).toBeNull();
    expect(result.comment).toContain("đúng");
  });

  it("không cho phép AI khen ĐÚNG bước mà kiểm chứng phát hiện lỗi rõ ràng", () => {
    const aiSaidRight = makeFeedback({
      stepStatus: "CORRECT",
      comment: "Bước này tốt.",
    });
    const result = reconcileFeedback(aiSaidRight, definiteError);
    expect(result.stepStatus).toBe("INCORRECT");
    expect(result.explanation).toContain("KHÔNG giữ nguyên nghiệm");
  });

  it("giữ nguyên đánh giá hợp lệ của AI", () => {
    const correctCall = makeFeedback({
      stepStatus: "CORRECT",
      comment: "Em làm đúng rồi.",
      verificationStatus: "verified",
    });
    const result = reconcileFeedback(correctCall, verified);
    expect(result.stepStatus).toBe("CORRECT");

    const wrongCall = makeFeedback({
      stepStatus: "INCORRECT",
      errorKind: "ALGEBRA_ERROR",
      verificationStatus: "unverified",
    });
    const result2 = reconcileFeedback(wrongCall, definiteError);
    expect(result2.stepStatus).toBe("INCORRECT");
    expect(result2.errorKind).toBe("ALGEBRA_ERROR");
  });

  it("cho phép giữ 'đúng một phần' khi AI chỉ nhận xét lỗi TRÌNH BÀY", () => {
    const presentationNote = makeFeedback({
      stepStatus: "PARTIALLY_CORRECT",
      errorKind: "PRESENTATION_ERROR",
      comment: "Em gộp nhiều phép vào một dòng, lần sau nên tách ra cho rõ nhé.",
    });
    const result = reconcileFeedback(presentationNote, verified);
    expect(result.stepStatus).toBe("PARTIALLY_CORRECT");
    expect(result.errorKind).toBe("PRESENTATION_ERROR");
  });

  it("không cho phép gắn lỗi TOÁN HỌC khi kiểm chứng xác nhận đúng", () => {
    const falseAccusation = makeFeedback({
      stepStatus: "PARTIALLY_CORRECT",
      errorKind: "FORMULA_ERROR",
      comment: "Dấu của em chưa chính xác.",
    });
    const result = reconcileFeedback(falseAccusation, verified);
    expect(result.stepStatus).toBe("CORRECT");
    expect(result.errorKind).toBeNull();
    expect(result.comment).toContain("đúng");
  });

  it("verified + AI INCORRECT có errorLine → CORRECT và XÓA errorLine (chấm đỏ)", () => {
    const aiSaidWrong = makeFeedback({
      stepStatus: "INCORRECT",
      errorKind: "CALCULATION_ERROR",
      errorLocation: "x = 4, y=3",
      errorLine: 2,
    });
    const result = reconcileFeedback(aiSaidWrong, verified);
    expect(result.stepStatus).toBe("CORRECT");
    expect(result.errorLine).toBeNull();
    expect(result.errorLocation).toBeNull();
  });

  it("comment đúng KHÔNG chứa chi tiết nghiệm (không lộ đáp án)", () => {
    const aiSaidWrong = makeFeedback({ stepStatus: "INCORRECT" });
    const result = reconcileFeedback(aiSaidWrong, verified);
    expect(result.comment).toBe("Bài làm của em đúng rồi nhé!");
    expect(result.comment).not.toContain("x = 4");
    expect(result.comment).not.toContain("-3");
  });

  it("PARTIALLY + errorKind null → GIỮ nguyên (AI phán thiếu chi tiết, không phải lỗi toán)", () => {
    const aiSaidPartial = makeFeedback({
      stepStatus: "PARTIALLY_CORRECT",
      comment: "Em đã có bước 5x = 20 nhưng thiếu bước cộng hai phương trình.",
      guidingQuestion: "Bước tiếp theo là gì?",
    });
    const result = reconcileFeedback(aiSaidPartial, verified);
    expect(result.stepStatus).toBe("PARTIALLY_CORRECT");
    expect(result.comment).toContain("thiếu bước");
    expect(result.guidingQuestion).toBe("Bước tiếp theo là gì?");
  });
});

describe("ensureExplanationLines — các phần phải xuống dòng", () => {
  it("nhãn dính giữa dòng → tách xuống dòng mới", () => {
    const fb = makeFeedback({
      explanation: "Em cộng đúng. Phần sai: cộng nhầm vế phải. Nguyên nhân: chưa kỹ.",
    });
    const fixed = ensureExplanationLines(fb).explanation!;
    expect(fixed).toContain("Em cộng đúng.\nPhần sai:");
    expect(fixed).toContain("Phần sai: cộng nhầm vế phải.\nNguyên nhân:");
  });

  it("đã xuống dòng sẵn → giữ nguyên", () => {
    const explanation = "Phần đúng: tốt.\nPhần sai: lệch.\nNguyên nhân: vội.";
    const fb = makeFeedback({ explanation });
    expect(ensureExplanationLines(fb).explanation).toBe(explanation);
  });

  it("không có nhãn phần → giữ nguyên", () => {
    const fb = makeFeedback({ explanation: "Bước này ổn rồi." });
    expect(ensureExplanationLines(fb).explanation).toBe("Bước này ổn rồi.");
  });

  it("explanation null → không lỗi", () => {
    const fb = makeFeedback({ explanation: null });
    expect(ensureExplanationLines(fb).explanation).toBeNull();
  });
});
