
import type { Grade } from "@/types/chat";

export type HintLevel = 1 | 2 | 3 | 4;

export const HINT_LEVELS: ReadonlyArray<{
  level: HintLevel;
  label: string;
  description: string;
}> = [
  {
    level: 1,
    label: "Cấp 1 – Gợi nhớ",
    description: "Nhắc kiến thức, nhắc quy tắc, không đưa phép biến đổi cụ thể.",
  },
  {
    level: 2,
    label: "Cấp 2 – Định hướng",
    description: "Hướng dẫn cách tiếp cận, đặt câu hỏi dẫn dắt.",
  },
  {
    level: 3,
    label: "Cấp 3 – Gợi ý thao tác",
    description:
      "Gợi ý phần tiếp theo, chỉ ra phép biến đổi cần làm, không giải thay học sinh.",
  },
  {
    level: 4,
    label: "Cấp 4 – Lời giải",
    description: "Hiển thị lời giải chi tiết — chỉ khi giáo viên cho phép.",
  },
];

export type QuestionType = "tu_luan" | "trac_nghiem" | "dien_dau";

export type StepStatus =
  | "CORRECT"
  | "PARTIALLY_CORRECT"
  | "INCORRECT"
  | "NEEDS_CLARIFICATION"
  | "NOT_VERIFIED";

export const STEP_STATUS_LABELS: Readonly<Record<StepStatus, string>> = {
  CORRECT: "Đúng",
  PARTIALLY_CORRECT: "Đúng một phần",
  INCORRECT: "Sai",
  NEEDS_CLARIFICATION: "Cần giải thích thêm",
  NOT_VERIFIED: "Chưa kiểm chứng",
};

export interface SupportConfig {
  aiEnabled: boolean;
  hintsEnabled: boolean;
  maxHintLevel: HintLevel;
  showSolutionAfterSubmit: boolean;
  maxAttempts: number;
  allowEditAfterFeedback: boolean;
  answerOpenAt: string | null;
}

export type AssignmentStatus = "draft" | "published" | "closed";

export interface QuestionDraft {
  content: string;
  type: QuestionType;
  expectedAnswer: string;
  referenceSolution: string;
  gradingGuide: string;
  commonMistakes: string;
  checkMethod: string;
  hints: Record<HintLevel, string>;
  problemImagePath: string | null;
  solutionImagePath: string | null;
}

export type VerificationStatus = "verified" | "partial" | "unverified";

export type { Grade };
