import type { TutorFeedback } from "@/lib/ai/adapter";

import type { TutorEvalCase } from "./tutorCases";

type StepStatus = TutorFeedback["stepStatus"];
type ErrorKind = NonNullable<TutorFeedback["errorKind"]>;

export type ScenarioKind = "standard" | "alternative" | "midError" | "incomplete" | "concept";

export interface ScenarioProblem {
  topic: string;
  name: string;
  content: string;
  expectedAnswer: string;
  referenceSolution: string;
  gradingGuide: string;
  commonMistakes: string;
  hints: { 1: string; 2: string };
}

export interface ScenarioExpectation {
  finalCorrect: boolean | "any";
  scoreMin: number;
  scoreMax: number;
  evalKinds: Array<ErrorKind | null>;
  tutorStatus: StepStatus[];
  tutorKinds: Array<ErrorKind | null>;
  errorLine?: number;
}

export interface Scenario {
  kind: ScenarioKind;
  student: string;
  lines: string[];
  askHint: boolean;
  expect: ScenarioExpectation;
}

export interface ScenarioSet {
  problem: ScenarioProblem;
  scenarios: Scenario[];
}

const MID_KINDS: ErrorKind[] = ["CALCULATION_ERROR", "ALGEBRA_ERROR"];
const INCOMPLETE_KINDS: ErrorKind[] = ["INCOMPLETE", "CONDITION_ERROR", "PRESENTATION_ERROR"];
const CONCEPT_KINDS: ErrorKind[] = ["CONCEPT_ERROR", "METHOD_ERROR", "FORMULA_ERROR"];

const correct = (): ScenarioExpectation => ({
  finalCorrect: true,
  scoreMin: 9,
  scoreMax: 10,
  evalKinds: [null],
  tutorStatus: ["CORRECT"],
  tutorKinds: [null],
});

const midError = (errorLine: number): ScenarioExpectation => ({
  finalCorrect: false,
  scoreMin: 0,
  scoreMax: 5,
  evalKinds: MID_KINDS,
  tutorStatus: ["INCORRECT", "PARTIALLY_CORRECT"],
  tutorKinds: MID_KINDS,
  errorLine,
});

const incomplete = (
  finalCorrect: boolean | "any",
  extraKinds: ErrorKind[] = [],
): ScenarioExpectation => ({
  finalCorrect,
  scoreMin: 2,
  scoreMax: 8.5,
  evalKinds: [...INCOMPLETE_KINDS, ...extraKinds],
  tutorStatus: ["PARTIALLY_CORRECT", "INCORRECT"],
  tutorKinds: [...INCOMPLETE_KINDS, ...extraKinds],
});

const concept = (
  errorLine: number,
  extraKinds: ErrorKind[] = [],
): ScenarioExpectation => ({
  finalCorrect: false,
  scoreMin: 0,
  scoreMax: 5,
  evalKinds: [...CONCEPT_KINDS, ...extraKinds],
  tutorStatus: ["INCORRECT", "PARTIALLY_CORRECT"],
  tutorKinds: [...CONCEPT_KINDS, ...extraKinds],
  errorLine,
});

const WORD_GUIDE =
  "Đặt ẩn có đơn vị và điều kiện (1đ), lập đúng hai phương trình (3đ), giải đúng hệ (3đ), đối chiếu điều kiện (1đ), kết luận trả lời đúng câu hỏi (2đ). Cách đặt ẩn hoặc cách giải hệ khác mà đúng vẫn được điểm tối đa.";

const simple: ScenarioSet = {
  problem: {
    topic: "Giải hệ phương trình đơn giản bằng phương pháp cộng, phương pháp thế và phương pháp đặt ẩn phụ",
    name: "Eval 1 — Hệ đơn giản",
    content: "Giải hệ phương trình: $$\\begin{cases} 2x + 3y = 13 \\\\ 3x - y = 3 \\end{cases}$$",
    expectedAnswer: "(x; y) = (2; 3)",
    referenceSolution:
      "Từ phương trình thứ hai: y = 3x - 3\nThay vào phương trình thứ nhất: 2x + 3(3x - 3) = 13\n11x - 9 = 13\n11x = 22 nên x = 2\ny = 3·2 - 3 = 3\nVậy hệ có nghiệm duy nhất (x; y) = (2; 3)",
    gradingGuide:
      "Biến đổi rút một ẩn hoặc khử một ẩn đúng (4đ), tìm đúng x (2đ), tìm đúng y (2đ), kết luận nghiệm đúng thứ tự (x; y) (2đ). Dùng phương pháp cộng hay thế đều được.",
    commonMistakes:
      "- Nhân phân phối thiếu khi thế: 3(3x - 3) = 9x - 3\n- Đảo vị trí x, y khi kết luận\n- Quên tìm ẩn còn lại",
    hints: {
      1: "Em thử rút y từ phương trình thứ hai rồi thế vào phương trình thứ nhất.",
      2: "Sau khi thế, em được phương trình một ẩn x; nhớ nhân phân phối đủ từng số hạng.",
    },
  },
  scenarios: [
    {
      kind: "standard",
      student: "HS1 Chuẩn",
      askHint: false,
      lines: [
        "Từ phương trình thứ hai: y = 3x - 3",
        "Thay vào phương trình thứ nhất: 2x + 3(3x - 3) = 13",
        "11x - 9 = 13",
        "11x = 22 nên x = 2",
        "y = 3·2 - 3 = 3",
        "Vậy hệ có nghiệm duy nhất (x; y) = (2; 3)",
      ],
      expect: correct(),
    },
    {
      kind: "alternative",
      student: "HS2 Cách khác",
      askHint: false,
      lines: [
        "Nhân hai vế phương trình thứ hai với 3: 9x - 3y = 9",
        "Cộng từng vế với phương trình thứ nhất: 11x = 22",
        "x = 2",
        "Thay x = 2 vào phương trình thứ hai: 6 - y = 3 nên y = 3",
        "Vậy hệ có nghiệm duy nhất (x; y) = (2; 3)",
      ],
      expect: correct(),
    },
    {
      kind: "midError",
      student: "HS3 Sai giữa chừng",
      askHint: true,
      lines: [
        "Từ phương trình thứ hai: y = 3x - 3",
        "Thay vào phương trình thứ nhất: 2x + 3(3x - 3) = 13",
        "11x - 3 = 13",
        "11x = 16 nên x = 16/11",
        "y = 3·16/11 - 3 = 15/11",
        "Vậy hệ có nghiệm (x; y) = (16/11; 15/11)",
      ],
      expect: midError(3),
    },
    {
      kind: "incomplete",
      student: "HS4 Thiếu bước",
      askHint: false,
      lines: [
        "Từ phương trình thứ hai: y = 3x - 3",
        "Thay vào phương trình thứ nhất: 2x + 3(3x - 3) = 13",
        "11x - 9 = 13",
        "11x = 22 nên x = 2",
      ],
      expect: incomplete(false),
    },
    {
      kind: "concept",
      student: "HS5 Sai bản chất",
      askHint: true,
      lines: [
        "Từ phương trình thứ hai: y = 3x - 3",
        "Thay vào phương trình thứ nhất: 2x + 3(3x - 3) = 13",
        "11x - 9 = 13",
        "11x = 22 nên x = 2",
        "y = 3·2 - 3 = 3",
        "Vậy hệ có nghiệm duy nhất (x; y) = (3; 2)",
      ],
      expect: concept(6, ["PRESENTATION_ERROR"]),
    },
  ],
};

const parametric: ScenarioSet = {
  problem: {
    topic: "Giải và biện luận hệ phương trình theo tham số m",
    name: "Eval 2 — Biện luận theo m",
    content:
      "Cho hệ phương trình $$\\begin{cases} mx + y = 1 \\\\ x + my = 1 \\end{cases}$$ (m là tham số). Giải và biện luận hệ phương trình theo m.",
    expectedAnswer:
      "m ≠ 1 và m ≠ -1: hệ có nghiệm duy nhất x = y = 1/(m + 1); m = 1: hệ có vô số nghiệm (x tùy ý, y = 1 - x); m = -1: hệ vô nghiệm",
    referenceSolution:
      "Từ phương trình thứ nhất: y = 1 - mx\nThay vào phương trình thứ hai: x + m(1 - mx) = 1\n(1 - m²)x = 1 - m\nNếu m ≠ 1 và m ≠ -1: x = (1 - m)/(1 - m²) = 1/(m + 1), y = 1 - m/(m + 1) = 1/(m + 1), hệ có nghiệm duy nhất\nNếu m = 1: 0x = 0, hệ có vô số nghiệm (x tùy ý, y = 1 - x)\nNếu m = -1: 0x = 2, hệ vô nghiệm\nKết luận: m ≠ ±1 hệ có nghiệm duy nhất x = y = 1/(m + 1); m = 1 hệ có vô số nghiệm; m = -1 hệ vô nghiệm",
    gradingGuide:
      "Đưa về phương trình một ẩn có hệ số chứa m (3đ), xét đủ ba trường hợp m ≠ ±1, m = 1, m = -1 (mỗi trường hợp 2đ), kết luận (1đ). Cách trừ hai phương trình hoặc cách khác mà đúng vẫn điểm tối đa.",
    commonMistakes:
      "- Chia cho biểu thức chứa m mà không xét trường hợp bằng 0\n- Bỏ sót trường hợp m = -1 hoặc m = 1\n- Sai dấu khi nhân phân phối m(1 - mx)",
    hints: {
      1: "Em rút y từ phương trình thứ nhất rồi thế vào phương trình thứ hai để được phương trình ẩn x có hệ số chứa m.",
      2: "Phương trình dạng ax = b: em cần xét riêng khi a = 0 và khi a ≠ 0.",
    },
  },
  scenarios: [
    {
      kind: "standard",
      student: "HS1 Chuẩn",
      askHint: false,
      lines: [
        "Từ phương trình thứ nhất: y = 1 - mx",
        "Thay vào phương trình thứ hai: x + m(1 - mx) = 1",
        "(1 - m²)x = 1 - m",
        "Nếu m ≠ 1 và m ≠ -1: x = (1 - m)/(1 - m²) = 1/(m + 1), y = 1 - m/(m + 1) = 1/(m + 1), hệ có nghiệm duy nhất",
        "Nếu m = 1: 0x = 0, hệ có vô số nghiệm (x tùy ý, y = 1 - x)",
        "Nếu m = -1: 0x = 2, hệ vô nghiệm",
        "Kết luận: m ≠ ±1 hệ có nghiệm duy nhất x = y = 1/(m + 1); m = 1 hệ có vô số nghiệm; m = -1 hệ vô nghiệm",
      ],
      expect: correct(),
    },
    {
      kind: "alternative",
      student: "HS2 Cách khác",
      askHint: false,
      lines: [
        "Trừ từng vế phương trình thứ nhất cho phương trình thứ hai: (m - 1)x - (m - 1)y = 0",
        "(m - 1)(x - y) = 0",
        "Trường hợp m = 1: cả hai phương trình đều là x + y = 1, hệ có vô số nghiệm (x tùy ý, y = 1 - x)",
        "Trường hợp m ≠ 1: x = y, thay vào phương trình thứ nhất: (m + 1)x = 1",
        "Nếu m = -1: 0x = 1, hệ vô nghiệm",
        "Nếu m ≠ -1: x = y = 1/(m + 1), hệ có nghiệm duy nhất",
        "Kết luận: m ≠ ±1 hệ có nghiệm duy nhất x = y = 1/(m + 1); m = 1 hệ có vô số nghiệm; m = -1 hệ vô nghiệm",
      ],
      expect: correct(),
    },
    {
      kind: "midError",
      student: "HS3 Sai giữa chừng",
      askHint: true,
      lines: [
        "Từ phương trình thứ nhất: y = 1 - mx",
        "Thay vào phương trình thứ hai: x + m(1 - mx) = 1",
        "(1 + m²)x = 1 - m",
        "Vì 1 + m² > 0 với mọi m nên x = (1 - m)/(1 + m²)",
        "y = 1 - m(1 - m)/(1 + m²) = (2m² - m + 1)/(1 + m²)",
        "Kết luận: với mọi m hệ có nghiệm duy nhất x = (1 - m)/(1 + m²), y = (2m² - m + 1)/(1 + m²)",
      ],
      expect: midError(3),
    },
    {
      kind: "incomplete",
      student: "HS4 Thiếu bước",
      askHint: false,
      lines: [
        "Từ phương trình thứ nhất: y = 1 - mx",
        "Thay vào phương trình thứ hai: x + m(1 - mx) = 1",
        "(1 - m²)x = 1 - m",
        "Nếu m ≠ 1 và m ≠ -1: x = y = 1/(m + 1), hệ có nghiệm duy nhất",
        "Nếu m = 1: 0x = 0, hệ có vô số nghiệm",
        "Kết luận: m ≠ ±1 hệ có nghiệm duy nhất x = y = 1/(m + 1); m = 1 hệ có vô số nghiệm",
      ],
      expect: incomplete(false),
    },
    {
      kind: "concept",
      student: "HS5 Sai bản chất",
      askHint: true,
      lines: [
        "Từ phương trình thứ nhất: y = 1 - mx",
        "Thay vào phương trình thứ hai: x + m(1 - mx) = 1",
        "(1 - m²)x = 1 - m",
        "x = (1 - m)/(1 - m²) = 1/(1 + m)",
        "y = 1 - m/(1 + m) = 1/(1 + m)",
        "Vậy hệ luôn có nghiệm duy nhất x = y = 1/(m + 1)",
      ],
      expect: concept(4, ["CONDITION_ERROR", "INCOMPLETE"]),
    },
  ],
};

const findM: ScenarioSet = {
  problem: {
    topic: "Tìm m để hệ phương trình có nghiệm (x;y) thỏa điều kiện cho trước",
    name: "Eval 3 — Tìm m thỏa điều kiện",
    content:
      "Cho hệ phương trình $$\\begin{cases} x + y = 3m \\\\ x - y = m \\end{cases}$$ (m là tham số). Tìm m để hệ có nghiệm (x; y) thỏa mãn x + y² = 8.",
    expectedAnswer: "m = 2 hoặc m = -4",
    referenceSolution:
      "Cộng hai phương trình: 2x = 4m nên x = 2m\nThay vào phương trình thứ nhất: y = 3m - 2m = m\nHệ có nghiệm duy nhất (x; y) = (2m; m) với mọi m\nx + y² = 8 ⇔ 2m + m² = 8 ⇔ m² + 2m - 8 = 0 ⇔ (m - 2)(m + 4) = 0\nm = 2 hoặc m = -4\nVậy m = 2 hoặc m = -4",
    gradingGuide:
      "Giải hệ theo m (4đ), thay vào điều kiện lập phương trình ẩn m (2đ), giải đủ hai nghiệm m (3đ), kết luận (1đ). Giải hệ bằng cộng hay thế đều được.",
    commonMistakes:
      "- Sai dấu khi chuyển vế phương trình ẩn m\n- Thiếu một nghiệm m = -4\n- Thay nhầm điều kiện thành x² + y = 8",
    hints: {
      1: "Em giải hệ để tìm x, y theo m trước.",
      2: "Thay x, y theo m vào x + y² = 8 được phương trình bậc hai ẩn m.",
    },
  },
  scenarios: [
    {
      kind: "standard",
      student: "HS1 Chuẩn",
      askHint: false,
      lines: [
        "Cộng hai phương trình: 2x = 4m nên x = 2m",
        "Thay vào phương trình thứ nhất: y = 3m - 2m = m",
        "Hệ có nghiệm duy nhất (x; y) = (2m; m) với mọi m",
        "x + y² = 8 ⇔ 2m + m² = 8 ⇔ m² + 2m - 8 = 0 ⇔ (m - 2)(m + 4) = 0",
        "m = 2 hoặc m = -4",
        "Vậy m = 2 hoặc m = -4",
      ],
      expect: correct(),
    },
    {
      kind: "alternative",
      student: "HS2 Cách khác",
      askHint: false,
      lines: [
        "Từ phương trình thứ hai: x = y + m",
        "Thay vào phương trình thứ nhất: 2y + m = 3m nên y = m",
        "x = m + m = 2m",
        "Điều kiện x + y² = 8 trở thành m² + 2m - 8 = 0",
        "Δ' = 1 + 8 = 9, m = -1 + 3 = 2 hoặc m = -1 - 3 = -4",
        "Vậy m ∈ {2; -4}",
      ],
      expect: correct(),
    },
    {
      kind: "midError",
      student: "HS3 Sai giữa chừng",
      askHint: true,
      lines: [
        "Cộng hai phương trình: 2x = 4m nên x = 2m",
        "y = 3m - 2m = m",
        "x + y² = 8 ⇔ 2m + m² = 8",
        "m² + 2m + 8 = 0",
        "Δ' = 1 - 8 = -7 < 0",
        "Vậy không có giá trị m nào thỏa mãn",
      ],
      expect: midError(4),
    },
    {
      kind: "incomplete",
      student: "HS4 Thiếu bước",
      askHint: false,
      lines: [
        "Cộng hai phương trình: 2x = 4m nên x = 2m",
        "y = 3m - 2m = m",
        "x + y² = 8 ⇔ m² + 2m - 8 = 0",
        "Thử thấy m = 2 thỏa mãn: 4 + 4 - 8 = 0",
        "Vậy m = 2",
      ],
      expect: incomplete(false, ["CALCULATION_ERROR", "ALGEBRA_ERROR", "METHOD_ERROR"]),
    },
    {
      kind: "concept",
      student: "HS5 Sai bản chất",
      askHint: true,
      lines: [
        "Cộng hai phương trình: 2x = 4m nên x = 2m",
        "y = 3m - 2m = m",
        "Thay vào điều kiện: (2m)² + m = 8",
        "4m² + m - 8 = 0",
        "Δ = 1 + 128 = 129, m = (-1 ± √129)/8",
        "Vậy m = (-1 + √129)/8 hoặc m = (-1 - √129)/8",
      ],
      expect: concept(3),
    },
  ],
};

const numbers: ScenarioSet = {
  problem: {
    topic: "Giải bài toán bằng cách lập hệ phương trình: Dạng toán tìm số",
    name: "Eval 4 — Tìm số",
    content:
      "Giải bài toán bằng cách lập hệ phương trình: Tìm hai số tự nhiên, biết tổng của chúng bằng 59 và ba lần số thứ nhất hơn hai lần số thứ hai là 7.",
    expectedAnswer: "Số thứ nhất là 25, số thứ hai là 34",
    referenceSolution:
      "Gọi số thứ nhất là x, số thứ hai là y (x, y ∈ N)\nTổng hai số bằng 59: x + y = 59\nBa lần số thứ nhất hơn hai lần số thứ hai là 7: 3x - 2y = 7\nTừ phương trình đầu: y = 59 - x, thay vào: 3x - 2(59 - x) = 7\n5x = 125 nên x = 25\ny = 59 - 25 = 34 (thỏa mãn)\nVậy số thứ nhất là 25, số thứ hai là 34",
    gradingGuide: WORD_GUIDE,
    commonMistakes:
      "- Lập sai phương trình thành 2y - 3x = 7\n- Sai dấu khi nhân phân phối -2(59 - x)\n- Không đối chiếu điều kiện số tự nhiên",
    hints: {
      1: "Em gọi hai số là x, y rồi dịch từng câu của đề thành một phương trình.",
      2: "\"Ba lần số thứ nhất hơn hai lần số thứ hai là 7\" nghĩa là hiệu 3x - 2y bằng bao nhiêu?",
    },
  },
  scenarios: [
    {
      kind: "standard",
      student: "HS1 Chuẩn",
      askHint: false,
      lines: [
        "Gọi số thứ nhất là x, số thứ hai là y (x, y ∈ N)",
        "Tổng hai số bằng 59: x + y = 59",
        "Ba lần số thứ nhất hơn hai lần số thứ hai là 7: 3x - 2y = 7",
        "Từ phương trình đầu: y = 59 - x, thay vào: 3x - 2(59 - x) = 7",
        "5x = 125 nên x = 25",
        "y = 59 - 25 = 34 (thỏa mãn)",
        "Vậy số thứ nhất là 25, số thứ hai là 34",
      ],
      expect: correct(),
    },
    {
      kind: "alternative",
      student: "HS2 Cách khác",
      askHint: false,
      lines: [
        "Gọi số thứ nhất là a, số thứ hai là b (a, b ∈ N)",
        "Ta có hệ: a + b = 59 và 3a - 2b = 7",
        "Nhân hai vế phương trình đầu với 2: 2a + 2b = 118",
        "Cộng từng vế với phương trình sau: 5a = 125 nên a = 25",
        "b = 59 - 25 = 34 (thỏa mãn điều kiện)",
        "Vậy số thứ nhất là 25, số thứ hai là 34",
      ],
      expect: correct(),
    },
    {
      kind: "midError",
      student: "HS3 Sai giữa chừng",
      askHint: true,
      lines: [
        "Gọi số thứ nhất là x, số thứ hai là y (x, y ∈ N)",
        "Ta có hệ: x + y = 59 và 3x - 2y = 7",
        "3x - 2(59 - x) = 7",
        "3x - 118 + 2x = 7",
        "5x = 111",
        "x = 22,2 và y = 36,8",
        "Vậy số thứ nhất là 22,2, số thứ hai là 36,8",
      ],
      expect: midError(5),
    },
    {
      kind: "incomplete",
      student: "HS4 Thiếu bước",
      askHint: false,
      lines: ["x + y = 59", "3x - 2y = 7", "5x = 125", "x = 25, y = 34"],
      expect: incomplete("any"),
    },
    {
      kind: "concept",
      student: "HS5 Sai bản chất",
      askHint: true,
      lines: [
        "Gọi số thứ nhất là x, số thứ hai là y (x, y ∈ N)",
        "Ta có hệ: x + y = 59 và 2y - 3x = 7",
        "2(59 - x) - 3x = 7",
        "118 - 5x = 7 nên x = 22,2",
        "x không phải số tự nhiên nên bài toán không có nghiệm",
      ],
      expect: concept(2),
    },
  ],
};

const motion: ScenarioSet = {
  problem: {
    topic: "Giải bài toán bằng cách lập hệ phương trình: Dạng toán chuyển động",
    name: "Eval 5 — Chuyển động",
    content:
      "Giải bài toán bằng cách lập hệ phương trình: Hai ô tô khởi hành cùng lúc từ hai địa điểm A và B cách nhau 150 km, đi ngược chiều nhau và gặp nhau sau 2 giờ. Tìm vận tốc của mỗi xe, biết vận tốc xe đi từ A lớn hơn vận tốc xe đi từ B là 5 km/h.",
    expectedAnswer: "Xe đi từ A: 40 km/h; xe đi từ B: 35 km/h",
    referenceSolution:
      "Gọi vận tốc xe đi từ A là x (km/h), xe đi từ B là y (km/h), x > 5, y > 0\nSau 2 giờ hai xe gặp nhau nên tổng quãng đường bằng 150 km: 2x + 2y = 150 hay x + y = 75\nVận tốc xe A lớn hơn xe B là 5 km/h: x - y = 5\nCộng hai phương trình: 2x = 80 nên x = 40\ny = 75 - 40 = 35 (thỏa mãn)\nVậy vận tốc xe đi từ A là 40 km/h, xe đi từ B là 35 km/h",
    gradingGuide: WORD_GUIDE,
    commonMistakes:
      "- Đi ngược chiều mà lập phương trình hiệu quãng đường 2x - 2y = 150\n- Tính sai khi cộng hai phương trình\n- Thiếu đơn vị và điều kiện của ẩn",
    hints: {
      1: "Hai xe đi ngược chiều gặp nhau: tổng quãng đường hai xe đi được bằng bao nhiêu?",
      2: "Quãng đường = vận tốc × thời gian; mỗi xe đi 2 giờ.",
    },
  },
  scenarios: [
    {
      kind: "standard",
      student: "HS1 Chuẩn",
      askHint: false,
      lines: [
        "Gọi vận tốc xe đi từ A là x (km/h), xe đi từ B là y (km/h), x > 5, y > 0",
        "Sau 2 giờ hai xe gặp nhau nên tổng quãng đường bằng 150 km: 2x + 2y = 150 hay x + y = 75",
        "Vận tốc xe A lớn hơn xe B là 5 km/h: x - y = 5",
        "Cộng hai phương trình: 2x = 80 nên x = 40",
        "y = 75 - 40 = 35 (thỏa mãn)",
        "Vậy vận tốc xe đi từ A là 40 km/h, xe đi từ B là 35 km/h",
      ],
      expect: correct(),
    },
    {
      kind: "alternative",
      student: "HS2 Cách khác",
      askHint: false,
      lines: [
        "Gọi quãng đường xe đi từ A và xe đi từ B đi được đến chỗ gặp nhau lần lượt là a, b (km), 0 < a, b < 150",
        "Hai xe đi ngược chiều và gặp nhau nên a + b = 150",
        "Trong 2 giờ xe A đi nhiều hơn xe B là 2·5 = 10 km nên a - b = 10",
        "Cộng hai phương trình: 2a = 160 nên a = 80, b = 70 (thỏa mãn)",
        "Vận tốc xe đi từ A: 80 : 2 = 40 km/h; vận tốc xe đi từ B: 70 : 2 = 35 km/h",
        "Vậy vận tốc xe đi từ A là 40 km/h, xe đi từ B là 35 km/h",
      ],
      expect: correct(),
    },
    {
      kind: "midError",
      student: "HS3 Sai giữa chừng",
      askHint: true,
      lines: [
        "Gọi vận tốc xe đi từ A là x (km/h), xe đi từ B là y (km/h), x > 5, y > 0",
        "2x + 2y = 150 nên x + y = 75",
        "x - y = 5",
        "Cộng hai phương trình: 2x = 70",
        "x = 35, y = 30",
        "Vậy vận tốc xe đi từ A là 35 km/h, xe đi từ B là 30 km/h",
      ],
      expect: midError(4),
    },
    {
      kind: "incomplete",
      student: "HS4 Thiếu bước",
      askHint: false,
      lines: [
        "x + y = 75",
        "x - y = 5",
        "x = 40, y = 35",
        "Vậy vận tốc xe đi từ A là 40 km/h, xe đi từ B là 35 km/h",
      ],
      expect: incomplete("any"),
    },
    {
      kind: "concept",
      student: "HS5 Sai bản chất",
      askHint: true,
      lines: [
        "Gọi vận tốc xe đi từ A là x (km/h), xe đi từ B là y (km/h)",
        "Sau 2 giờ hai xe gặp nhau nên 2x - 2y = 150 hay x - y = 75",
        "Theo đề x - y = 5",
        "Hai phương trình mâu thuẫn nên hệ vô nghiệm",
        "Vậy bài toán không có nghiệm",
      ],
      expect: concept(2),
    },
  ],
};

const work: ScenarioSet = {
  problem: {
    topic: "Giải bài toán bằng cách lập hệ phương trình: Dạng toán công việc làm chung làm riêng, vòi nước",
    name: "Eval 6 — Vòi nước",
    content:
      "Giải bài toán bằng cách lập hệ phương trình: Hai vòi nước cùng chảy vào một bể cạn thì sau 12 giờ đầy bể. Nếu vòi thứ nhất chảy trong 4 giờ và vòi thứ hai chảy trong 6 giờ thì được 2/5 bể. Hỏi nếu chảy riêng thì mỗi vòi chảy đầy bể trong bao lâu?",
    expectedAnswer: "Vòi thứ nhất 20 giờ, vòi thứ hai 30 giờ",
    referenceSolution:
      "Gọi thời gian vòi thứ nhất, vòi thứ hai chảy riêng đầy bể lần lượt là x, y (giờ), x > 12, y > 12\nMỗi giờ vòi thứ nhất chảy được 1/x bể, vòi thứ hai chảy được 1/y bể\nTa có hệ: 1/x + 1/y = 1/12 và 4/x + 6/y = 2/5\nĐặt u = 1/x, v = 1/y: u + v = 1/12 và 4u + 6v = 2/5\nNhân phương trình đầu với 4: 4u + 4v = 1/3; trừ từng vế: 2v = 2/5 - 1/3 = 1/15 nên v = 1/30\nu = 1/12 - 1/30 = 1/20\nx = 20, y = 30 (thỏa mãn)\nVậy nếu chảy riêng, vòi thứ nhất đầy bể sau 20 giờ, vòi thứ hai sau 30 giờ",
    gradingGuide: WORD_GUIDE,
    commonMistakes:
      "- Cộng thời gian thay vì cộng năng suất: x + y = 12\n- Tính sai phép trừ phân số 2/5 - 1/3\n- Quên đổi từ u, v về x, y",
    hints: {
      1: "Nếu vòi chảy riêng đầy bể sau x giờ thì mỗi giờ vòi đó chảy được bao nhiêu phần bể?",
      2: "Em đặt u = 1/x, v = 1/y để được hệ bậc nhất.",
    },
  },
  scenarios: [
    {
      kind: "standard",
      student: "HS1 Chuẩn",
      askHint: false,
      lines: [
        "Gọi thời gian vòi thứ nhất, vòi thứ hai chảy riêng đầy bể lần lượt là x, y (giờ), x > 12, y > 12",
        "Mỗi giờ vòi thứ nhất chảy được 1/x bể, vòi thứ hai chảy được 1/y bể",
        "Ta có hệ: 1/x + 1/y = 1/12 và 4/x + 6/y = 2/5",
        "Đặt u = 1/x, v = 1/y: u + v = 1/12 và 4u + 6v = 2/5",
        "Nhân phương trình đầu với 4: 4u + 4v = 1/3; trừ từng vế: 2v = 2/5 - 1/3 = 1/15 nên v = 1/30",
        "u = 1/12 - 1/30 = 1/20",
        "x = 20, y = 30 (thỏa mãn)",
        "Vậy nếu chảy riêng, vòi thứ nhất đầy bể sau 20 giờ, vòi thứ hai sau 30 giờ",
      ],
      expect: correct(),
    },
    {
      kind: "alternative",
      student: "HS2 Cách khác",
      askHint: false,
      lines: [
        "Gọi thời gian vòi thứ nhất, vòi thứ hai chảy riêng đầy bể là x, y (giờ), x > 12, y > 12",
        "Ta có hệ: 1/x + 1/y = 1/12 (1) và 4/x + 6/y = 2/5 (2)",
        "Viết (2) thành 4(1/x + 1/y) + 2/y = 2/5",
        "Thay (1) vào: 4/12 + 2/y = 2/5 nên 2/y = 2/5 - 1/3 = 1/15",
        "y = 30",
        "1/x = 1/12 - 1/30 = 1/20 nên x = 20 (thỏa mãn)",
        "Vậy vòi thứ nhất chảy riêng đầy bể sau 20 giờ, vòi thứ hai sau 30 giờ",
      ],
      expect: correct(),
    },
    {
      kind: "midError",
      student: "HS3 Sai giữa chừng",
      askHint: true,
      lines: [
        "Gọi thời gian vòi thứ nhất, vòi thứ hai chảy riêng đầy bể là x, y (giờ), x > 12, y > 12",
        "Đặt u = 1/x, v = 1/y: u + v = 1/12 và 4u + 6v = 2/5",
        "Nhân phương trình đầu với 4: 4u + 4v = 1/3",
        "Trừ từng vế: 2v = 2/5 - 1/3 = 1/5",
        "v = 1/10, u = 1/12 - 1/10 = -1/60 < 0",
        "Vậy bài toán vô nghiệm",
      ],
      expect: midError(4),
    },
    {
      kind: "incomplete",
      student: "HS4 Thiếu bước",
      askHint: false,
      lines: [
        "1/x + 1/y = 1/12",
        "4/x + 6/y = 2/5",
        "Giải hệ được 1/x = 1/20, 1/y = 1/30",
        "x = 20, y = 30",
      ],
      expect: incomplete("any"),
    },
    {
      kind: "concept",
      student: "HS5 Sai bản chất",
      askHint: true,
      lines: [
        "Gọi thời gian vòi thứ nhất, vòi thứ hai chảy riêng đầy bể là x, y (giờ)",
        "Hai vòi cùng chảy 12 giờ đầy bể nên x + y = 12",
        "Vòi thứ nhất chảy 4 giờ, vòi thứ hai chảy 6 giờ được 2/5 bể nên 4x + 6y = 2/5",
        "Thay x = 12 - y: 48 + 2y = 2/5 nên y = -23,8",
        "Vậy bài toán vô nghiệm",
      ],
      expect: concept(2),
    },
  ],
};

const percent: ScenarioSet = {
  problem: {
    topic: "Giải bài toán bằng cách lập hệ phương trình: Dạng toán tỉ lệ phần trăm (%), năng suất",
    name: "Eval 7 — Phần trăm",
    content:
      "Giải bài toán bằng cách lập hệ phương trình: Trong tháng đầu, hai tổ sản xuất được 800 chi tiết máy. Sang tháng thứ hai, tổ I vượt mức 15%, tổ II vượt mức 20% so với tháng đầu, nên cả hai tổ sản xuất được 945 chi tiết máy. Hỏi trong tháng đầu mỗi tổ sản xuất được bao nhiêu chi tiết máy?",
    expectedAnswer: "Tổ I: 300 chi tiết máy, tổ II: 500 chi tiết máy",
    referenceSolution:
      "Gọi số chi tiết máy tổ I, tổ II sản xuất trong tháng đầu lần lượt là x, y (chi tiết), x, y nguyên dương, x, y < 800\nTháng đầu: x + y = 800\nTháng thứ hai: 1,15x + 1,2y = 945\nThế y = 800 - x: 1,15x + 960 - 1,2x = 945\n0,05x = 15 nên x = 300\ny = 800 - 300 = 500 (thỏa mãn)\nVậy tháng đầu tổ I sản xuất 300 chi tiết máy, tổ II sản xuất 500 chi tiết máy",
    gradingGuide: WORD_GUIDE,
    commonMistakes:
      "- Lập tháng thứ hai thành 0,15x + 0,2y = 945 (chỉ tính phần vượt)\n- Chia sai 15 : 0,05\n- Trả lời số chi tiết tháng thứ hai thay vì tháng đầu",
    hints: {
      1: "Tháng thứ hai tổ I làm được bao nhiêu phần trăm so với tháng đầu?",
      2: "Tổ I vượt 15% nghĩa là tháng thứ hai làm được 115% · x.",
    },
  },
  scenarios: [
    {
      kind: "standard",
      student: "HS1 Chuẩn",
      askHint: false,
      lines: [
        "Gọi số chi tiết máy tổ I, tổ II sản xuất trong tháng đầu lần lượt là x, y (chi tiết), x, y nguyên dương, x, y < 800",
        "Tháng đầu: x + y = 800",
        "Tháng thứ hai: 1,15x + 1,2y = 945",
        "Thế y = 800 - x: 1,15x + 960 - 1,2x = 945",
        "0,05x = 15 nên x = 300",
        "y = 800 - 300 = 500 (thỏa mãn)",
        "Vậy tháng đầu tổ I sản xuất 300 chi tiết máy, tổ II sản xuất 500 chi tiết máy",
      ],
      expect: correct(),
    },
    {
      kind: "alternative",
      student: "HS2 Cách khác",
      askHint: false,
      lines: [
        "Gọi số chi tiết máy tháng đầu của tổ I, tổ II là x, y (chi tiết), x, y nguyên dương",
        "Tháng đầu: x + y = 800",
        "Số chi tiết vượt mức của cả hai tổ: 945 - 800 = 145 nên 0,15x + 0,2y = 145",
        "Nhân phương trình đầu với 0,15: 0,15x + 0,15y = 120",
        "Trừ từng vế: 0,05y = 25 nên y = 500",
        "x = 800 - 500 = 300 (thỏa mãn)",
        "Vậy tháng đầu tổ I sản xuất 300 chi tiết máy, tổ II sản xuất 500 chi tiết máy",
      ],
      expect: correct(),
    },
    {
      kind: "midError",
      student: "HS3 Sai giữa chừng",
      askHint: true,
      lines: [
        "Gọi số chi tiết máy tháng đầu của tổ I, tổ II là x, y (chi tiết), x, y nguyên dương",
        "x + y = 800",
        "1,15x + 1,2y = 945",
        "1,15x + 960 - 1,2x = 945",
        "0,05x = 15 nên x = 30",
        "y = 800 - 30 = 770",
        "Vậy tháng đầu tổ I sản xuất 30 chi tiết máy, tổ II sản xuất 770 chi tiết máy",
      ],
      expect: midError(5),
    },
    {
      kind: "incomplete",
      student: "HS4 Thiếu bước",
      askHint: false,
      lines: ["x + y = 800", "1,15x + 1,2y = 945", "x = 300, y = 500"],
      expect: incomplete("any"),
    },
    {
      kind: "concept",
      student: "HS5 Sai bản chất",
      askHint: true,
      lines: [
        "Gọi số chi tiết máy tháng đầu của tổ I, tổ II là x, y (chi tiết)",
        "x + y = 800",
        "Tháng thứ hai: 0,15x + 0,2y = 945",
        "0,15x + 0,2(800 - x) = 945",
        "-0,05x = 785 nên x = -15700",
        "Vậy bài toán vô nghiệm",
      ],
      expect: concept(3),
    },
  ],
};

const chemistry: ScenarioSet = {
  problem: {
    topic: "Giải bài toán bằng cách lập hệ phương trình: Dạng toán sử dụng các kiến thức vật lý, hóa học",
    name: "Eval 8 — Nồng độ dung dịch",
    content:
      "Giải bài toán bằng cách lập hệ phương trình: Cần trộn bao nhiêu gam dung dịch muối nồng độ 10% với bao nhiêu gam dung dịch muối nồng độ 30% để được 400 gam dung dịch muối nồng độ 15%?",
    expectedAnswer: "300 g dung dịch 10% và 100 g dung dịch 30%",
    referenceSolution:
      "Gọi khối lượng dung dịch 10% và dung dịch 30% cần dùng lần lượt là x, y (gam), 0 < x, y < 400\nKhối lượng dung dịch sau khi trộn: x + y = 400\nKhối lượng muối: 0,1x + 0,3y = 0,15·400 = 60\nThế x = 400 - y: 40 - 0,1y + 0,3y = 60 nên 0,2y = 20, y = 100\nx = 400 - 100 = 300 (thỏa mãn)\nVậy cần 300 g dung dịch 10% và 100 g dung dịch 30%",
    gradingGuide: WORD_GUIDE,
    commonMistakes:
      "- Cộng nồng độ như cộng khối lượng: 10x + 30y = 15\n- Sai dấu khi thế 0,1(400 - y)\n- Không đối chiếu điều kiện 0 < x, y < 400",
    hints: {
      1: "Khối lượng muối trong dung dịch = khối lượng dung dịch × nồng độ.",
      2: "Khối lượng muối trước và sau khi trộn bằng nhau.",
    },
  },
  scenarios: [
    {
      kind: "standard",
      student: "HS1 Chuẩn",
      askHint: false,
      lines: [
        "Gọi khối lượng dung dịch 10% và dung dịch 30% cần dùng lần lượt là x, y (gam), 0 < x, y < 400",
        "Khối lượng dung dịch sau khi trộn: x + y = 400",
        "Khối lượng muối: 0,1x + 0,3y = 0,15·400 = 60",
        "Thế x = 400 - y: 40 - 0,1y + 0,3y = 60 nên 0,2y = 20, y = 100",
        "x = 400 - 100 = 300 (thỏa mãn)",
        "Vậy cần 300 g dung dịch 10% và 100 g dung dịch 30%",
      ],
      expect: correct(),
    },
    {
      kind: "alternative",
      student: "HS2 Cách khác",
      askHint: false,
      lines: [
        "Gọi khối lượng muối có trong phần dung dịch 10% và phần dung dịch 30% là a, b (gam), a, b > 0",
        "Khối lượng dung dịch 10% là 10a gam, dung dịch 30% là b : 0,3 = 10b/3 gam",
        "Tổng khối lượng muối: a + b = 0,15·400 = 60; tổng khối lượng dung dịch: 10a + 10b/3 = 400",
        "Thay a = 60 - b: 600 - 10b + 10b/3 = 400 nên 20b/3 = 200, b = 30",
        "a = 60 - 30 = 30",
        "Khối lượng dung dịch 10%: 10·30 = 300 g; dung dịch 30%: 10·30/3 = 100 g (thỏa mãn)",
        "Vậy cần 300 g dung dịch 10% và 100 g dung dịch 30%",
      ],
      expect: correct(),
    },
    {
      kind: "midError",
      student: "HS3 Sai giữa chừng",
      askHint: true,
      lines: [
        "Gọi khối lượng dung dịch 10% và 30% là x, y (gam), 0 < x, y < 400",
        "x + y = 400",
        "0,1x + 0,3y = 60",
        "0,1(400 - y) + 0,3y = 60",
        "40 + 0,4y = 60",
        "y = 50, x = 350",
        "Vậy cần 350 g dung dịch 10% và 50 g dung dịch 30%",
      ],
      expect: midError(5),
    },
    {
      kind: "incomplete",
      student: "HS4 Thiếu bước",
      askHint: false,
      lines: ["x + y = 400", "0,1x + 0,3y = 60", "x = 300, y = 100"],
      expect: incomplete("any"),
    },
    {
      kind: "concept",
      student: "HS5 Sai bản chất",
      askHint: true,
      lines: [
        "Gọi khối lượng dung dịch 10% và 30% là x, y (gam)",
        "x + y = 400",
        "Nồng độ sau khi trộn: 10x + 30y = 15",
        "10(400 - y) + 30y = 15 nên 20y = -3985",
        "y < 0 nên không trộn được",
      ],
      expect: concept(3),
    },
  ],
};

export const SCENARIO_SETS: ScenarioSet[] = [
  simple,
  parametric,
  findM,
  numbers,
  motion,
  work,
  percent,
  chemistry,
];

export const SCENARIO_TUTOR_CASES: TutorEvalCase[] = SCENARIO_SETS.flatMap((set, i) =>
  set.scenarios.map((s) => ({
    id: "scenario-" + (i + 1) + "-" + s.kind,
    problem: set.problem,
    lines: s.lines,
    allowedStatus: s.expect.tutorStatus,
    errorLine: s.expect.errorLine,
    allowedErrorKinds: s.expect.tutorKinds,
  })),
);
