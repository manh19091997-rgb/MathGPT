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
