import type { TutorFeedback } from "@/lib/ai/adapter";

type StepStatus = TutorFeedback["stepStatus"];
type ErrorKind = NonNullable<TutorFeedback["errorKind"]>;

export interface TutorProblem {
  content: string;
  expectedAnswer: string;
  referenceSolution: string;
  commonMistakes: string;
}

export interface TutorEvalCase {
  id: string;
  problem: TutorProblem;
  lines: string[];
  allowedStatus: StepStatus[];
  errorLine?: number;
  allowedErrorKinds?: Array<ErrorKind | null>;
}

const linear: TutorProblem = {
  content: "Giải phương trình: 3x + 5 = 20",
  expectedAnswer: "x = 5",
  referenceSolution: "3x = 20 - 5\n3x = 15\nx = 15 : 3\nx = 5",
  commonMistakes: "- Chuyển vế không đổi dấu\n- Tính sai khi trừ",
};

const system: TutorProblem = {
  content:
    "Giải hệ phương trình bằng phép cộng đại số: $$\\begin{cases} 3x + 2y = 6 \\\\ 2x - 2y = 14 \\end{cases}$$",
  expectedAnswer: "x = 4, y = -3",
  referenceSolution:
    "Cộng hai vế hai phương trình: 5x = 20 nên x = 4\nThay x = 4 vào phương trình đầu: 12 + 2y = 6 nên y = -3",
  commonMistakes:
    "- Cộng sai vế phải khi cộng hai phương trình\n- Sai dấu khi chuyển vế tìm y\n- Đảo vị trí x, y khi kết luận",
};

const bracket: TutorProblem = {
  content: "Giải phương trình: 2(x - 3) = 4",
  expectedAnswer: "x = 5",
  referenceSolution: "2x - 6 = 4\n2x = 10\nx = 5",
  commonMistakes: "- Nhân phân phối thiếu: 2(x - 3) = 2x - 3",
};

const negative: TutorProblem = {
  content: "Giải phương trình x + 3 = -2",
  expectedAnswer: "x = -5",
  referenceSolution: "x = -2 - 3\nx = -5",
  commonMistakes: "- Chuyển vế sai dấu",
};

const NOT_DONE: StepStatus[] = ["PARTIALLY_CORRECT"];
const WRONG: StepStatus[] = ["INCORRECT", "PARTIALLY_CORRECT"];
const MATH_ERRORS: ErrorKind[] = [
  "ALGEBRA_ERROR",
  "CALCULATION_ERROR",
  "FORMULA_ERROR",
  "CONCEPT_ERROR",
  "METHOD_ERROR",
];

export const TUTOR_EVAL_CASES: TutorEvalCase[] = [
  {
    id: "linear-correct",
    problem: linear,
    lines: ["3x = 20 - 5", "3x = 15", "x = 5"],
    allowedStatus: ["CORRECT"],
  },
  {
    id: "linear-correct-plus-negative",
    problem: linear,
    lines: ["3x = 20 + (-5)", "3x = 15", "x = 5"],
    allowedStatus: ["CORRECT"],
  },
  {
    id: "linear-sign-error",
    problem: linear,
    lines: ["3x = 20 + 5", "3x = 25", "x = 25/3"],
    allowedStatus: WRONG,
    errorLine: 1,
    allowedErrorKinds: MATH_ERRORS,
  },
  {
    id: "linear-calc-error",
    problem: linear,
    lines: ["3x = 20 - 5", "3x = 14", "x = 14/3"],
    allowedStatus: WRONG,
    errorLine: 2,
    allowedErrorKinds: MATH_ERRORS,
  },
  {
    id: "linear-divide-as-subtract",
    problem: linear,
    lines: ["3x = 15", "x = 15 - 3", "x = 12"],
    allowedStatus: WRONG,
    errorLine: 2,
    allowedErrorKinds: MATH_ERRORS,
  },
  {
    id: "linear-answer-only",
    problem: linear,
    lines: ["x = 5"],
    allowedStatus: NOT_DONE,
    allowedErrorKinds: ["INCOMPLETE"],
  },
  {
    id: "linear-unfinished",
    problem: linear,
    lines: ["3x = 20 - 5"],
    allowedStatus: NOT_DONE,
  },
  {
    id: "system-correct-addition",
    problem: system,
    lines: [
      "(3x + 2y) + (2x - 2y) = 6 + 14",
      "5x = 20",
      "x = 4",
      "12 + 2y = 6",
      "2y = -6",
      "y = -3",
    ],
    allowedStatus: NOT_DONE,
    allowedErrorKinds: ["INCOMPLETE"],
  },
  {
    id: "system-correct-addition-concluded",
    problem: system,
    lines: [
      "(3x + 2y) + (2x - 2y) = 6 + 14",
      "5x = 20",
      "x = 4",
      "12 + 2y = 6",
      "2y = -6",
      "y = -3",
      "Vậy hệ có nghiệm (x; y) = (4; -3)",
    ],
    allowedStatus: ["CORRECT"],
  },
  {
    id: "system-correct-substitution",
    problem: system,
    lines: [
      "x = 7 + y",
      "3(7 + y) + 2y = 6",
      "21 + 5y = 6",
      "5y = -15",
      "y = -3",
      "x = 7 - 3 = 4",
      "Vậy x = 4, y = -3",
    ],
    allowedStatus: ["CORRECT"],
  },
  {
    id: "system-add-error",
    problem: system,
    lines: ["5x = 8", "x = 8/5"],
    allowedStatus: WRONG,
    errorLine: 1,
    allowedErrorKinds: MATH_ERRORS,
  },
  {
    id: "system-sign-error-y",
    problem: system,
    lines: ["5x = 20", "x = 4", "12 + 2y = 6", "2y = 18", "y = 9"],
    allowedStatus: WRONG,
    errorLine: 4,
    allowedErrorKinds: MATH_ERRORS,
  },
  {
    id: "system-thin-solution",
    problem: system,
    lines: ["5x = 20", "x = 4, y = -3"],
    allowedStatus: NOT_DONE,
    allowedErrorKinds: ["INCOMPLETE"],
  },
  {
    id: "system-swapped-conclusion",
    problem: system,
    lines: [
      "5x = 20",
      "x = 4",
      "12 + 2y = 6",
      "2y = -6",
      "y = -3",
      "x = -3, y = 4",
    ],
    allowedStatus: WRONG,
  },
  {
    id: "bracket-distribution-error",
    problem: bracket,
    lines: ["2x - 3 = 4", "2x = 7", "x = 7/2"],
    allowedStatus: WRONG,
    errorLine: 1,
    allowedErrorKinds: MATH_ERRORS,
  },
  {
    id: "bracket-correct-divide-first",
    problem: bracket,
    lines: ["x - 3 = 2", "x = 5"],
    allowedStatus: ["CORRECT"],
  },
  {
    id: "negative-sign-chain",
    problem: negative,
    lines: ["x = -2 - 3", "x = -+5"],
    allowedStatus: ["CORRECT", "PARTIALLY_CORRECT"],
    allowedErrorKinds: [null, "PRESENTATION_ERROR"],
  },
];

const fraction: TutorProblem = {
  content: "Tính: $\\frac{1}{2} + \\frac{1}{3}$",
  expectedAnswer: "5/6",
  referenceSolution: "1/2 + 1/3 = 3/6 + 2/6 = 5/6",
  commonMistakes: "- Cộng tử với tử, mẫu với mẫu",
};

const wordLinear: TutorProblem = {
  content:
    "Tìm một số, biết rằng nếu nhân số đó với 3 rồi cộng thêm 5 thì được 20.",
  expectedAnswer: "Số cần tìm là 5",
  referenceSolution:
    "Gọi số cần tìm là x\nTa có 3x + 5 = 20\n3x = 15\nx = 5\nVậy số cần tìm là 5",
  commonMistakes: "- Lập sai phương trình\n- Quên trả lời câu hỏi của đề",
};

const wordSystem: TutorProblem = {
  content: "Tổng của hai số là 10, hiệu của chúng là 4. Tìm hai số đó.",
  expectedAnswer: "Hai số là 7 và 3",
  referenceSolution:
    "Gọi số lớn là a, số bé là b\na + b = 10 và a - b = 4\n2a = 14 nên a = 7\nb = 10 - 7 = 3\nVậy hai số là 7 và 3",
  commonMistakes: "- Cộng sai hai phương trình\n- Quên kết luận",
};

const quadratic: TutorProblem = {
  content: "Giải phương trình: $x^2 - 5x + 6 = 0$",
  expectedAnswer: "x = 2; x = 3",
  referenceSolution:
    "Δ = 25 - 24 = 1\nx1 = (5 + 1)/2 = 3\nx2 = (5 - 1)/2 = 2\nVậy phương trình có hai nghiệm x = 2; x = 3",
  commonMistakes: "- Tính sai Δ\n- Thiếu một nghiệm",
};

const inequality: TutorProblem = {
  content: "Giải bất phương trình: 2x - 3 > 5",
  expectedAnswer: "x > 4",
  referenceSolution: "2x > 8\nx > 4\nVậy nghiệm của bất phương trình là x > 4",
  commonMistakes: "- Chuyển vế sai dấu\n- Chia cho số âm không đổi chiều",
};

const simplify: TutorProblem = {
  content: "Rút gọn biểu thức: $A = (x + 2)^2 - x(x + 4)$",
  expectedAnswer: "A = 4",
  referenceSolution: "A = x^2 + 4x + 4 - x^2 - 4x\nA = 4",
  commonMistakes: "- Khai triển sai hằng đẳng thức (x + 2)^2",
};

const geometry: TutorProblem = {
  content:
    "Cho tam giác ABC vuông tại A có AB = 3 cm, AC = 4 cm. Tính độ dài cạnh BC.",
  expectedAnswer: "BC = 5 cm",
  referenceSolution:
    "Áp dụng định lí Pythagore: BC^2 = AB^2 + AC^2 = 9 + 16 = 25\nBC = 5 cm\nVậy BC = 5 cm",
  commonMistakes: "- Cộng độ dài thay vì cộng bình phương",
};

const percent: TutorProblem = {
  content:
    "Một chiếc áo giá 200 000 đồng, được giảm giá 15%. Hỏi giá chiếc áo sau khi giảm là bao nhiêu?",
  expectedAnswer: "170 000 đồng",
  referenceSolution:
    "Số tiền được giảm: 200 000 . 15% = 30 000 (đồng)\nGiá sau khi giảm: 200 000 - 30 000 = 170 000 (đồng)\nVậy giá chiếc áo sau khi giảm là 170 000 đồng",
  commonMistakes: "- Tính sai phần trăm\n- Lấy số tiền giảm làm đáp số",
};

const ANY_ERROR: Array<ErrorKind | null> = [
  ...MATH_ERRORS,
  "CONDITION_ERROR",
  "INCOMPLETE",
];

export const TOPIC_EVAL_CASES: TutorEvalCase[] = [
  {
    id: "fraction-correct",
    problem: fraction,
    lines: ["1/2 + 1/3 = 3/6 + 2/6", "= 5/6"],
    allowedStatus: ["CORRECT"],
  },
  {
    id: "fraction-add-across",
    problem: fraction,
    lines: ["1/2 + 1/3 = 2/5"],
    allowedStatus: WRONG,
    errorLine: 1,
    allowedErrorKinds: MATH_ERRORS,
  },
  {
    id: "word-linear-correct",
    problem: wordLinear,
    lines: [
      "Gọi số cần tìm là x",
      "3x + 5 = 20",
      "3x = 15",
      "x = 5",
      "Vậy số cần tìm là 5",
    ],
    allowedStatus: ["CORRECT"],
  },
  {
    id: "word-linear-no-conclusion",
    problem: wordLinear,
    lines: ["Gọi số cần tìm là x", "3x + 5 = 20", "3x = 15", "x = 5"],
    allowedStatus: NOT_DONE,
    allowedErrorKinds: ["INCOMPLETE"],
  },
  {
    id: "word-linear-wrong-equation",
    problem: wordLinear,
    lines: [
      "Gọi số cần tìm là x",
      "3(x + 5) = 20",
      "3x = 5",
      "x = 5/3",
      "Vậy số cần tìm là 5/3",
    ],
    allowedStatus: WRONG,
    errorLine: 2,
    allowedErrorKinds: MATH_ERRORS,
  },
  {
    id: "word-system-correct",
    problem: wordSystem,
    lines: [
      "Gọi số lớn là a, số bé là b",
      "a + b = 10",
      "a - b = 4",
      "2a = 14",
      "a = 7",
      "b = 3",
      "Vậy hai số là 7 và 3",
    ],
    allowedStatus: ["CORRECT"],
  },
  {
    id: "word-system-calc-error",
    problem: wordSystem,
    lines: [
      "Gọi số lớn là a, số bé là b",
      "a + b = 10",
      "a - b = 4",
      "2a = 6",
      "a = 3",
      "b = 7",
      "Vậy hai số là 3 và 7",
    ],
    allowedStatus: WRONG,
    errorLine: 4,
    allowedErrorKinds: MATH_ERRORS,
  },
  {
    id: "quadratic-correct",
    problem: quadratic,
    lines: [
      "Δ = 25 - 24 = 1",
      "x1 = (5 + 1)/2 = 3",
      "x2 = (5 - 1)/2 = 2",
      "Vậy phương trình có hai nghiệm x = 2; x = 3",
    ],
    allowedStatus: ["CORRECT"],
  },
  {
    id: "quadratic-delta-error",
    problem: quadratic,
    lines: [
      "Δ = 25 + 24 = 49",
      "x1 = (5 + 7)/2 = 6",
      "x2 = (5 - 7)/2 = -1",
      "Vậy x = 6; x = -1",
    ],
    allowedStatus: WRONG,
    errorLine: 1,
    allowedErrorKinds: MATH_ERRORS,
  },
  {
    id: "quadratic-missing-root",
    problem: quadratic,
    lines: [
      "Δ = 25 - 24 = 1",
      "x1 = (5 + 1)/2 = 3",
      "Vậy phương trình có nghiệm x = 3",
    ],
    allowedStatus: WRONG,
    allowedErrorKinds: ANY_ERROR,
  },
  {
    id: "inequality-correct",
    problem: inequality,
    lines: ["2x > 8", "x > 4", "Vậy nghiệm của bất phương trình là x > 4"],
    allowedStatus: ["CORRECT"],
  },
  {
    id: "inequality-sign-error",
    problem: inequality,
    lines: ["2x > 2", "x > 1", "Vậy x > 1"],
    allowedStatus: WRONG,
    errorLine: 1,
    allowedErrorKinds: MATH_ERRORS,
  },
  {
    id: "simplify-correct",
    problem: simplify,
    lines: ["A = x^2 + 4x + 4 - x^2 - 4x", "A = 4"],
    allowedStatus: ["CORRECT"],
  },
  {
    id: "simplify-expand-error",
    problem: simplify,
    lines: ["A = x^2 + 4 - x^2 - 4x", "A = 4 - 4x"],
    allowedStatus: WRONG,
    errorLine: 1,
    allowedErrorKinds: MATH_ERRORS,
  },
  {
    id: "geometry-correct",
    problem: geometry,
    lines: ["BC^2 = AB^2 + AC^2 = 9 + 16 = 25", "BC = 5 cm", "Vậy BC = 5 cm"],
    allowedStatus: ["CORRECT"],
  },
  {
    id: "geometry-add-lengths",
    problem: geometry,
    lines: ["BC = AB + AC = 3 + 4 = 7 cm", "Vậy BC = 7 cm"],
    allowedStatus: WRONG,
    errorLine: 1,
    allowedErrorKinds: MATH_ERRORS,
  },
  {
    id: "percent-correct",
    problem: percent,
    lines: [
      "Số tiền được giảm: 200 000 . 15% = 30 000 (đồng)",
      "Giá sau khi giảm: 200 000 - 30 000 = 170 000 (đồng)",
      "Vậy giá chiếc áo sau khi giảm là 170 000 đồng",
    ],
    allowedStatus: ["CORRECT"],
  },
  {
    id: "percent-wrong-percent",
    problem: percent,
    lines: [
      "Số tiền được giảm: 200 000 . 15% = 3 000 (đồng)",
      "Giá sau khi giảm: 200 000 - 3 000 = 197 000 (đồng)",
      "Vậy giá chiếc áo sau khi giảm là 197 000 đồng",
    ],
    allowedStatus: WRONG,
    errorLine: 1,
    allowedErrorKinds: MATH_ERRORS,
  },
  {
    id: "percent-no-conclusion",
    problem: percent,
    lines: [
      "Số tiền được giảm: 200 000 . 15% = 30 000 (đồng)",
      "Giá sau khi giảm: 200 000 - 30 000 = 170 000 (đồng)",
    ],
    allowedStatus: ["CORRECT", "PARTIALLY_CORRECT"],
  },
];
