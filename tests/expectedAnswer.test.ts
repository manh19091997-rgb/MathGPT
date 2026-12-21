import { describe, expect, it } from "vitest";

import { reconcileFeedback } from "@/lib/ai/feedback";
import { countUnfinishedSinceCorrect } from "@/lib/db/tutor";
import { checkExpectedAnswer } from "@/lib/math/expected";
import { analyzeAnswerText } from "@/lib/math/verify";
import {
  applyExpectedAnswer,
  askForUnknownMeaning,
} from "@/lib/tutor/expectedVerdict";

const PARAMETER =
  "Cho hệ phương trình:\nx + 2y = m + 3\n2x - 3y = m\nTìm m để hệ có nghiệm thỏa mãn x + y = -3.";
const PARAMETER_ANSWER = "m = -6, x = -3, y = 0";
const TEAMS =
  "Hai tổ sản xuất theo kế hoạch làm 600 sản phẩm. Thực tế tổ 1 vượt 10%, tổ 2 vượt 20% nên làm được 685 sản phẩm. Tính số sản phẩm mỗi tổ phải làm theo kế hoạch.";
const TEAMS_ANSWER = "x = 350; y = 250";

const judge = (answer: string, problem: string, expected: string) =>
  applyExpectedAnswer(analyzeAnswerText(answer, problem), expected);

describe("kiểm thử theo yêu cầu: hệ có tham số", () => {
  const afterSubstitution = (line: string) =>
    judge(`x = m + 3 - 2y\n${line}`, PARAMETER, PARAMETER_ANSWER).verification;

  it.each(["2(m+3-2y) - 3y = m", "2m+6-4y-3y = m", "2m+6-7y = m"])(
    "A, D, E: không báo sai %s",
    (line) => {
      expect(afterSubstitution(line).definiteError).toBe(false);
    },
  );

  it.each(["2m+3-2y = m", "2m+6-2y = m"])("B, C: báo sai %s", (line) => {
    expect(afterSubstitution(line).definiteError).toBe(true);
  });

  it("F: đáp án cuối sai → sai chắc chắn", () => {
    const result = judge("m = 6", PARAMETER, PARAMETER_ANSWER);
    expect(result.verification.definiteError).toBe(true);
  });

  it("G: đảo x và y → hỏi ý nghĩa biến", () => {
    const result = judge("m = -6, x = 0, y = -3", PARAMETER, PARAMETER_ANSWER);
    expect(result.askUnknownMeaning).toBe(true);
  });

  it("đáp án đúng trên nhiều dòng → đã kiểm chứng", () => {
    const result = judge(
      "m = -6\nx = -3\ny = 0",
      PARAMETER,
      PARAMETER_ANSWER,
    );
    expect(result.verification.status).toBe("verified");
  });
});

describe("bài lời văn hai tổ sản xuất", () => {
  it("sai số → sai chắc chắn, không lộ đáp án trong detail", () => {
    const { verification } = judge("x=300, y=385", TEAMS, TEAMS_ANSWER);
    expect(verification.definiteError).toBe(true);
    expect(verification.detail).not.toMatch(/\d/);
  });

  it("đảo vị trí → không cho chấm đúng", () => {
    const result = judge("x = 250, y = 350", TEAMS, TEAMS_ANSWER);
    expect(result.askUnknownMeaning).toBe(true);
    const feedback = askForUnknownMeaning({
      stepStatus: "CORRECT",
      errorKind: null,
      comment: "",
      errorLocation: null,
      explanation: null,
      guidingQuestion: null,
      nextHint: null,
      verificationStatus: "unverified",
    });
    expect(feedback.stepStatus).toBe("NEEDS_CLARIFICATION");
  });

  it.each(["Gọi", "Cho", "Giả sử", "Coi"])(
    "bài có dòng đặt ẩn (%s) → không kết luận sai",
    (verb) => {
      const result = judge(
        `${verb} x, y là số sản phẩm thực tế\nx = 385, y = 300`,
        TEAMS,
        TEAMS_ANSWER,
      );
      expect(result.verification.definiteError).toBe(false);
    },
  );

  it.each(["CORRECT", "PARTIALLY_CORRECT"] as const)(
    "đảo ẩn mà AI chấm %s → vẫn hỏi lại",
    (stepStatus) => {
      const feedback = askForUnknownMeaning({
        stepStatus,
        errorKind: "INCOMPLETE",
        comment: "Đáp án của em đúng rồi!",
        errorLocation: null,
        explanation: null,
        guidingQuestion: null,
        nextHint: null,
        verificationStatus: "unverified",
      });
      expect(feedback.stepStatus).toBe("NEEDS_CLARIFICATION");
      expect(feedback.comment).not.toContain("Đáp án của em đúng");
    },
  );

  it.each([
    ["x = 1000", "x = 1.000"],
    ["x = 1.000", "x = 1000"],
  ])("số hàng nghìn mơ hồ (%s / %s) → bỏ qua", (answer, expected) => {
    expect(checkExpectedAnswer([answer], expected)).toBeNull();
  });

  it("số thập phân 0.125 vẫn đối chiếu được", () => {
    expect(checkExpectedAnswer(["x = 0,125"], "x = 0.125")?.kind).toBe("match");
  });

  it.each([
    "Tổ 1: 350, tổ 2: 250",
    "x = 2 hoặc x = 3",
    "x = 2, x = 3",
    "",
  ])("đáp án chuẩn không đọc chắc được (%s) → bỏ qua", (expected) => {
    expect(checkExpectedAnswer(["x = 1"], expected)).toBeNull();
  });

  it("chỉ đúng một phần đáp án → bỏ qua", () => {
    expect(checkExpectedAnswer(["x = 350"], TEAMS_ANSWER)).toBeNull();
  });
});

describe("trạng thái khi đáp số sai", () => {
  it.each(["PARTIALLY_CORRECT", "NEEDS_CLARIFICATION", "CORRECT"] as const)(
    "AI chấm %s → vẫn là sai",
    (stepStatus) => {
      const { verification } = judge("x=300, y=385", TEAMS, TEAMS_ANSWER);
      const feedback = reconcileFeedback(
        {
          stepStatus,
          errorKind: "INCOMPLETE",
          comment: "",
          errorLocation: null,
          explanation: null,
          guidingQuestion: null,
          nextHint: null,
          verificationStatus: "unverified",
        },
        verification,
      );
      expect(feedback.stepStatus).toBe("INCORRECT");
      expect(feedback.errorKind).not.toBe("INCOMPLETE");
      expect(feedback.comment).toContain("chưa đúng");
      expect(feedback.explanation).toBe(verification.detail);
    },
  );
});

describe("đáp án làm tròn", () => {
  it.each([
    ["x = 1/3", "x = 0,33"],
    ["x = 0,33", "x = 1/3"],
    ["x = 1,41", "x = 1.414"],
  ])("%s so với %s → bỏ qua", (answer, expected) => {
    expect(checkExpectedAnswer([answer], expected)).toBeNull();
  });

  it.each([
    ["x = 0,5", "x = 0,33"],
    ["x = 351", "x = 350"],
  ])("%s so với %s → sai", (answer, expected) => {
    expect(checkExpectedAnswer([answer], expected)?.kind).toBe("wrong");
  });
});

describe("bộ đếm lần sai", () => {
  const row = (step_status: string, answer_snapshot: string) => ({
    step_status,
    answer_snapshot,
  });

  it("đếm bài sai và bài dở dang kể từ lần đúng gần nhất", () => {
    expect(
      countUnfinishedSinceCorrect(
        [
          row("INCORRECT", "a"),
          row("PARTIALLY_CORRECT", "b"),
          row("NEEDS_CLARIFICATION", "c"),
          row("CORRECT", "d"),
          row("INCORRECT", "e"),
        ],
        "new",
      ),
    ).toBe(2);
  });

  it("gửi lại cùng nội dung không tăng số đếm", () => {
    const rows = [row("INCORRECT", "a"), row("INCORRECT", "a")];
    expect(countUnfinishedSinceCorrect(rows, "a")).toBe(0);
    expect(countUnfinishedSinceCorrect(rows, "b")).toBe(1);
  });
});
