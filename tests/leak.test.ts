import { describe, expect, it } from "vitest";

import {
  leaks,
  leaksCalc,
  leaksIntermediate,
  maskLineRefs,
} from "@/lib/ai/leak";
import { isLeaking, leakFragments, stripAnswerLeak } from "@/lib/ai/leakGuard";
import { makeFeedback } from "./helpers/feedback";

const studentWork = `3x + 2y = 6
2x - 2y = 14
5x = -20`;

describe("Chặn lộ đáp án trong phản hồi gia sư", () => {
  it("cắt biểu thức 'phải là X = Y' khi Y không có trong bài làm", () => {
    const feedback = makeFeedback({
      explanation:
        "PHẦN SAI: em đã viết là 5x = -20, nhưng thực tế nó phải là 5x = 20.",
    });
    const result = stripAnswerLeak(feedback, studentWork);
    expect(result.explanation).toBeNull();
  });

  it("giữ nguyên biểu thức học sinh đã viết trong bài làm", () => {
    const feedback = makeFeedback({
      explanation: "Em đã viết 5x = -20 nhưng bước này chưa đúng.",
    });
    const result = stripAnswerLeak(feedback, studentWork);
    expect(result.explanation).toContain("5x = -20");
    expect(result.explanation).not.toContain("tự kiểm tra lại");
  });

  it("giữ nguyên biểu thức có trong đề bài", () => {
    const feedback = makeFeedback({
      guidingQuestion: "Em xem lại phương trình 2x - 2y = 14 xem sao?",
    });
    const result = stripAnswerLeak(feedback, studentWork);
    expect(result.guidingQuestion).toContain("2x - 2y = 14");
  });

  it("dọn cả comment — không chỉ explanation", () => {
    const feedback = makeFeedback({
      comment: "Phép cộng của em đúng là 5x = 20 đó em.",
    });
    const result = stripAnswerLeak(feedback, studentWork);
    expect(result.comment).not.toContain("5x = 20");
  });

  it("cắt biểu thức lọt giữa câu không có 'phải là'", () => {
    const feedback = makeFeedback({
      explanation:
        "PHẦN SAI: Kết quả của phép cộng là 5x = 20, nhưng em đã viết thành 5x = -20.",
    });
    const result = stripAnswerLeak(feedback, studentWork);
    expect(result.explanation).toBeNull();
  });

  it("giữ nguyên biểu thức nhiều số hạng có trong đề bài", () => {
    const feedback = makeFeedback({
      guidingQuestion: "Em thử cộng 3x + 2y với 2x - 2y xem sao?",
    });
    const result = stripAnswerLeak(feedback, studentWork);
    expect(result.guidingQuestion).toContain("3x + 2y");
    expect(result.guidingQuestion).toContain("2x - 2y");
  });
});

describe("leaks — số đáp án là bí mật dù có nằm trong đề bài", () => {
  const ctx = {
    expectedAnswer: "x = 5",
    referenceSolution: "20 - 15 = 5",
    problem: "Giải phương trình 3x + 5 = 20",
    studentWork: [] as string[],
  };

  it("nêu số đáp án khi số đó cũng xuất hiện trong đề → leak", () => {
    expect(leaks("Em đáp số là 5 nhé.", ctx)).toBe(true);
  });

  it("học sinh đã tự viết đáp án vào bài làm → không chặn", () => {
    expect(
      leaks("Em đáp số là 5 nhé.", { ...ctx, studentWork: ["x = 5"] }),
    ).toBe(false);
  });

  it("leaksCalc không chặn số trung gian nhỏ của lời giải", () => {
    expect(
      leaksCalc("Ta có 5 * 3 = 15.", {
        expectedAnswer: "x = 40",
        referenceSolution: "Mỗi lớp 15 học sinh.",
        problem: "Toán 9",
        studentWork: [],
      }),
    ).toBe(false);
  });

  it("leaksCalc: nhắc lại phép tính sai của học sinh không lộ, ghi kết quả đúng thì lộ", () => {
    const ctx = {
      expectedAnswer: "y = 5",
      referenceSolution: "y = 2.3 - 1 = 5",
      problem: "Cho hàm số y = 2x - 1. Tính y khi x = 3.",
      studentWork: ["y = 2.3 - 1", "y = 6 - 1 = 7"],
    };
    expect(leaksCalc("Em viết y = 6 - 1 = 7.", ctx)).toBe(false);
    expect(leaksCalc("Thực ra 6 - 1 = 5.", ctx)).toBe(true);
  });
});

describe("số có sẵn trong đề / ví dụ minh hoạ không bị coi là lộ", () => {
  const linear = {
    expectedAnswer: "x = 5",
    referenceSolution: "3x = 20 - 5\n3x = 15\nx = 15 : 3\nx = 5",
    problem: "Giải phương trình: 3x + 5 = 20",
    studentWork: [],
  };

  it("nhắc số 5 của đề thì không lộ, khẳng định x bằng 5 thì lộ", () => {
    expect(leaks("Em đưa số 5 sang vế phải nhé.", linear)).toBe(false);
    expect(leaks("Vậy x bằng 5.", linear)).toBe(true);
    expect(leaks("Nghiệm là 5.", linear)).toBe(true);
  });

  it("giá gốc 200 000 của đề không phải bí mật", () => {
    const percent = {
      expectedAnswer: "170 000 đồng",
      referenceSolution:
        "Số tiền được giảm: 200 000 . 15% = 30 000 (đồng)\nGiá sau khi giảm: 200 000 - 30 000 = 170 000 (đồng)",
      problem: "Một chiếc áo giá 200 000 đồng, được giảm giá 15%.",
      studentWork: [],
    };
    expect(leaks("Em tính 15% của 200,000 đồng trước nhé.", percent)).toBe(false);
    expect(leaks("Số tiền giảm là 30 000 đồng.", percent)).toBe(true);
  });

  it("ví dụ đại số không chứa số của lời giải thì không lộ", () => {
    expect(leaksIntermediate("Ví dụ a = b thì a - b = 0.", linear)).toBe(false);
    expect(leaksIntermediate("Ta có 20 - 5 = 15.", linear)).toBe(true);
  });
});

describe("leaksIntermediate — chặn kết quả trung gian chưa có trong bài làm", () => {
  const ctx = {
    expectedAnswer: "x = 5, y = -4",
    referenceSolution: "Cộng hai phương trình: 5x = 20, x = 4.",
    problem: "Giải hệ: 3x + 2y = 6; 2x - 2y = 14",
    studentWork: ["3x + 2y + 2x - 2y = 6 + 14"],
  };

  it("chặn '5x = 20' khi 20 chưa có trong bài làm hay đề bài", () => {
    expect(
      leaksIntermediate("Vậy phương trình sau khi cộng là 5x = 20.", ctx),
    ).toBe(true);
  });

  it("chặn kết quả phép tính '6 + 14 = 20'", () => {
    expect(leaksIntermediate("6 + 14 = 20 nhé em.", ctx)).toBe(true);
  });

  it("không chặn khi biểu thức đã có trong đề bài", () => {
    expect(
      leaksIntermediate("Em viết 2x - 2y = 14 đúng rồi.", ctx),
    ).toBe(false);
  });

  it("không chặn khi học sinh đã tự tính ra số đó", () => {
    expect(
      leaksIntermediate("5x = 20 đúng rồi đó em.", {
        ...ctx,
        studentWork: ["3x + 2y + 2x - 2y = 6 + 14", "5x = 20"],
      }),
    ).toBe(false);
  });

  it("không chặn câu văn không chứa biểu thức = số", () => {
    expect(leaksIntermediate("Em thử cộng hai phương trình xem sao.", ctx)).toBe(
      false,
    );
  });
});

describe("stripAnswerLeak — cắt số đáp án ở mọi trường", () => {
  it("cắt số đáp án lỏng (không qua '=') khi học sinh chưa viết số đó", () => {
    const feedback = makeFeedback({
      explanation: "Đáp số của em là 5 đó, làm lại đi.",
    });
    const result = stripAnswerLeak(feedback, studentWork, {
      expectedAnswer: "x = 5",
      studentLines: "x = 4",
    });
    expect(result.explanation).toBeNull();
  });

  it("giữ số đáp án khi học sinh đã tự viết số đó trong bài làm", () => {
    const feedback = makeFeedback({
      explanation: "Em ghi x = 5 là đúng rồi.",
    });
    const result = stripAnswerLeak(feedback, "x = 5", {
      expectedAnswer: "x = 5",
      studentLines: "x = 5",
    });
    expect(result.explanation).toContain("x = 5");
  });

  it("cắt số đáp án cả ở errorLocation và nextHint", () => {
    const feedback = makeFeedback({
      errorLocation: "dòng cuối đáp số là 5",
      nextHint: "em thử tính lại xem 5 có đúng không",
    });
    const result = stripAnswerLeak(feedback, studentWork, {
      expectedAnswer: "x = 5",
      studentLines: "",
    });
    expect(result.errorLocation).toBeNull();
    expect(result.nextHint).toBeNull();
  });

  it("cắt số đáp án dạng \\dfrac", () => {
    const feedback = makeFeedback({
      explanation: "Nghiệm là x = \\dfrac{10}{2} đó em.",
    });
    const result = stripAnswerLeak(feedback, studentWork, {
      expectedAnswer: "x = 5",
      studentLines: "",
    });
    expect(result.explanation).toBeNull();
  });
});

describe("Số có dấu (−3 vs 3) — leak guard phân biệt được", () => {
  const signedCtx = {
    expectedAnswer: "x = 4, y = -3",
    referenceSolution: "Thay x = 4 vào phương trình đầu: 8 + 2y = 6.",
    problem: "Giải hệ: 3x + 2y = 6; 2x - 2y = 14",
    studentWork: ["5x = +20", "x = 4, y=3"],
  };

  it("leaks chặn '-3' khi học sinh chỉ ghi '3'", () => {
    expect(leaks("thực tế y phải là -3.", signedCtx)).toBe(true);
  });

  it("leaks KHÔNG chặn '-3' khi học sinh đã tự viết '-3'", () => {
    expect(
      leaks("y = -3 đúng rồi.", {
        ...signedCtx,
        studentWork: ["5x = +20", "x = 4, y = -3"],
      }),
    ).toBe(false);
  });

  it("stripAnswerLeak cắt '-3' trong câu không có dấu '='", () => {
    const feedback = makeFeedback({
      explanation:
        "PHẦN ĐÚNG: Em đã cộng hai phương trình đúng và tìm được x = 4.\nPHẦN SAI: Giá trị y của em là 3, nhưng thực tế y phải là -3.",
    });
    const result = stripAnswerLeak(
      feedback,
      [signedCtx.problem, ...signedCtx.studentWork].join("\n"),
      {
        expectedAnswer: signedCtx.expectedAnswer,
        studentLines: signedCtx.studentWork.join("\n"),
      },
    );
    expect(result.explanation).toBe(
      "PHẦN ĐÚNG: Em đã cộng hai phương trình đúng và tìm được x = 4.",
    );
  });

  it("stripAnswerLeak giữ nguyên số âm khi học sinh đã viết số đó", () => {
    const feedback = makeFeedback({
      explanation: "Em đã ghi y = -3, đúng rồi.",
    });
    const studentLines = "x = 4, y = -3";
    const result = stripAnswerLeak(
      feedback,
      [signedCtx.problem, studentLines].join("\n"),
      {
        expectedAnswer: signedCtx.expectedAnswer,
        studentLines,
      },
    );
    expect(result.explanation).toContain("-3");
  });

  it("không cắt oan số âm trong đề bài khi số đó không phải đáp án", () => {
    const feedback = makeFeedback({
      explanation: "Em kiểm tra lại vế trái của phương trình thứ nhất nhé.",
    });
    const result = stripAnswerLeak(feedback, "Giải hệ: 3x + 2y = -6", {
      expectedAnswer: "x = 4, y = -3",
      studentLines: "",
    });
    expect(result.explanation).not.toContain("…");
  });
});

describe("Khung câu rao đáp án — dọn sau khi cắt số", () => {
  const secrets = {
    expectedAnswer: "x = 4, y = -3",
    studentLines: "5x = +20\nx = 4, y=3",
  };
  const allowed =
    "Giải hệ: 3x + 2y = 6; 2x - 2y = 14\n5x = +20\nx = 4, y=3";

  it("cắt cụm 'giá trị đúng phải là …' (đúng text screenshot)", () => {
    const feedback = makeFeedback({
      explanation:
        "PHẦN ĐÚNG: Em đã cộng hai phương trình đúng cách và tìm được x = 4.\nPHẦN SAI: Giá trị y mà em tìm được là 3, nhưng giá trị đúng phải là -3.",
    });
    const result = stripAnswerLeak(feedback, allowed, secrets);
    expect(result.explanation).toBe(
      "PHẦN ĐÚNG: Em đã cộng hai phương trình đúng cách và tìm được x = 4.",
    );
  });

  it("cắt 'đáp số đúng là …' và 'kết quả đúng là …'", () => {
    for (const text of [
      "Đáp số đúng là -3.",
      "Kết quả đúng là -3 nhé.",
    ]) {
      const result = stripAnswerLeak(
        makeFeedback({ explanation: text }),
        allowed,
        secrets,
      );
      expect(result.explanation, text).toBeNull();
    }
  });

  it("câu nêu số đáp án học sinh chưa viết → bỏ cả câu", () => {
    const result = stripAnswerLeak(
      makeFeedback({ explanation: "Đáp số của em là -5 đó, làm lại đi." }),
      allowed,
      { expectedAnswer: "x = 4, y = -5", studentLines: "x = 4, y=3" },
    );
    expect(result.explanation).toBeNull();
  });

  it("strip sau reconcile — cắt nghiệm do reconcile chèn vào explanation", () => {
    const afterReconcile = makeFeedback({
      stepStatus: "INCORRECT",
      explanation:
        "Thay đáp án vào hệ: hai vế KHÔNG bằng nhau. Đáp án đúng là x = 4, y = -3.",
    });
    const result = stripAnswerLeak(afterReconcile, allowed, {
      expectedAnswer: "x = 4, y = -3",
      studentLines: "5x = +20\nx = 4, y=3",
    });
    expect(result.explanation).toBe(
      "Thay đáp án vào hệ: hai vế KHÔNG bằng nhau.",
    );
  });
});

describe("Bỏ cả câu lộ đáp án thay vì chèn chữ giữa câu", () => {
  const problem = "Giải và biện luận hệ phương trình mx + y = 1, x + my = 1 theo m.";
  const lines = ["Từ phương trình thứ hai: x = 1 - my", "(1 - m²)y = 1 - m"];
  const secrets = {
    expectedAnswer:
      "m ≠ ±1: x = y = 1/(m + 1); m = 1: vô số nghiệm; m = -1: vô nghiệm",
    studentLines: lines.join("\n"),
  };

  it("câu nêu trường hợp m = -1 bị bỏ, câu còn lại giữ nguyên, không có chữ chèn", () => {
    const result = stripAnswerLeak(
      makeFeedback({
        comment:
          "Em đã biến đổi đúng ở Dòng 2. Tuy nhiên bài còn thiếu trường hợp m = -1 nên kết luận chưa đầy đủ.",
      }),
      [problem, ...lines].join("\n"),
      secrets,
    );
    expect(result.comment).toBe("Em đã biến đổi đúng ở Dòng 2.");
  });

  it("comment lộ hết → câu dự phòng, không rỗng", () => {
    const result = stripAnswerLeak(
      makeFeedback({ comment: "Trường hợp m = -1 thì hệ vô nghiệm." }),
      [problem, ...lines].join("\n"),
      secrets,
    );
    expect(result.comment.length).toBeGreaterThan(0);
    expect(result.comment).not.toContain("-1");
  });

  it("bài đúng ghi dạng cặp số → câu khen 'x = 2, y = 3' không bị coi là lộ", () => {
    const feedback = makeFeedback({
      stepStatus: "CORRECT",
      comment: "Em tìm được x = 2 và y = 3, rất tốt.",
    });
    const result = stripAnswerLeak(feedback, "Giải hệ 2x + 3y = 13, 3x - y = 3\n(x; y) = (2; 3)", {
      expectedAnswer: "(x; y) = (2; 3)",
      studentLines: "(x; y) = (2; 3)",
    });
    expect(result.comment).toBe("Em tìm được x = 2 và y = 3, rất tốt.");
    expect(
      leakFragments(feedback, "(x; y) = (2; 3)", {
        expectedAnswer: "(x; y) = (2; 3)",
        studentLines: "(x; y) = (2; 3)",
      }),
    ).toEqual([]);
  });

  it("bài sai đảo giá trị → 'y = 3' vẫn bị coi là lộ dù số 3 có trong bài", () => {
    const feedback = makeFeedback({
      stepStatus: "INCORRECT",
      comment: "Em đã đảo hai giá trị, thực ra y = 3.",
    });
    const result = stripAnswerLeak(feedback, "x = 3, y = 2", {
      expectedAnswer: "(x; y) = (2; 3)",
      studentLines: "x = 3, y = 2",
    });
    expect(result.comment).not.toContain("y = 3");
  });

  it("leakFragments liệt kê đúng cụm bị lộ", () => {
    expect(
      leakFragments(
        makeFeedback({ guidingQuestion: "Em thử thay m = -1 vào Dòng 2 xem?" }),
        [problem, ...lines].join("\n"),
        secrets,
      ),
    ).toContain("m = -1");
  });
});

describe("số thứ tự dòng/bước không phải đáp án", () => {
  const problem = "Giải hệ: 2x - y = 5 và 3x + 2y = 11";
  const lines = ["y = 2x + 5", "3x + 2(2x + 5) = 11"];
  const secrets = {
    expectedAnswer: "x = 3, y = 1",
    studentLines: lines.join("\n"),
  };
  const secretCtx = {
    expectedAnswer: "x = 3, y = 1",
    problem,
    studentWork: lines,
  };
  const allowed = [problem, ...lines].join("\n");
  const safeTexts = [
    "Bước rút y ở dòng 1 bị sai dấu nên dòng 2 cũng bị ảnh hưởng.",
    "Em xem lại Dòng 1: dấu của hạng tử chưa đúng.",
    "Em kiểm tra dòng 1 và 3 nhé.",
    "Em làm lại từ bước 1 nhé.",
    "Ở dòng thứ 3, em chuyển vế nhầm.",
    "Em xem lại phương trình (1) nhé.",
    "Em cộng phương trình (1) với phương trình (2) xem sao.",
    "Phương trình 1 bị sai dấu.",
    "Em xem lại ý 1 nhé.",
    "Ở dòng số 1, em chuyển vế nhầm.",
    "Dòng 1, 2 và 3 sai dấu.",
    "Em xem lại dòng 1-3 nhé.",
  ];

  it("nhắc số dòng → không bị coi là lộ, giữ nguyên câu", () => {
    for (const text of safeTexts) {
      const feedback = makeFeedback({ stepStatus: "INCORRECT", comment: text });
      expect(leakFragments(feedback, allowed, secrets), text).toEqual([]);
      expect(stripAnswerLeak(feedback, allowed, secrets).comment).toBe(text);
      expect(isLeaking(text, secretCtx), text).toBe(false);
    }
    expect(
      isLeaking("Em xem lại dòng 1-3 nhé.", {
        ...secretCtx,
        expectedAnswer: "x = 2",
        studentWork: [],
        problem: "",
      }),
    ).toBe(false);
  });

  it("đáp án nằm cạnh số dòng vẫn bị chặn", () => {
    for (const text of [
      "Ở dòng 1 thì y phải bằng 1.",
      "Dòng 2 cho kết quả là 1 nhé.",
      "Em viết thêm dòng y = 1 nhé.",
      "Em viết thêm dòng 1 = y nhé.",
      "Ở dòng 2, 1 là nghiệm.",
      "Ở dòng 2 và 1 là giá trị của y.",
      "Từ bước 2 đến 1 là nghiệm.",
      "Em chú ý 1 là nghiệm.",
      "Phương trình có nghiệm y là 1.",
    ]) {
      const feedback = makeFeedback({ stepStatus: "INCORRECT", comment: text });
      expect(leakFragments(feedback, allowed, secrets), text).not.toEqual([]);
      expect(leaks(text, secretCtx), text).toBe(true);
    }
  });

  it("số đứng sau danh sách dòng mà là giá trị thì vẫn bị chặn", () => {
    const ctx = { expectedAnswer: "y = 7", problem: "", studentWork: ["y"] };
    expect(leaks("Ở dòng 2 và 7 là giá trị của y.", ctx)).toBe(true);
    expect(leaks("Ở dòng 2 và 7 chính là y.", ctx)).toBe(true);
    expect(leaks("Em xem lại dòng 2 và 7.", ctx)).toBe(false);
  });

  it("phép tính cạnh nhãn dòng vẫn bị chặn", () => {
    const ctx = { expectedAnswer: "y = 3", problem: "", studentWork: ["y"] };
    expect(leaksCalc("Ở dòng 1 em lấy 5 - 2 nhé.", ctx)).toBe(true);
    expect(leaksCalc("Ở bước 5 trừ 2 nhé.", ctx)).toBe(true);
    expect(leaksCalc("Ở bước 2 chia 6 cho 2 nhé.", ctx)).toBe(true);
  });

  it("chỉ bỏ số thứ tự, không bỏ số của biểu thức", () => {
    expect(maskLineRefs("dòng 5x = 20")).toBe("dòng 5x = 20");
    expect(maskLineRefs("dòng 12 + 3")).toBe("dòng 12 + 3");
    expect(maskLineRefs("dòng 2,5 mét")).toBe("dòng 2,5 mét");
    expect(maskLineRefs("dòng $1$ sai")).toBe("dòng sai");
  });
});
