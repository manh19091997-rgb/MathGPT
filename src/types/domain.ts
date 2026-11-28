/**
 * Các kiểu dữ liệu nghiệp vụ dùng chung cho cả hai cổng
 * (Teacher Portal và Student Portal).
 *
 * Giai đoạn 1: dùng cho giao diện.
 * Các giai đoạn sau: mở rộng cùng cơ sở dữ liệu (Supabase) —
 * giữ nguyên tên và ngữ nghĩa để không phải viết lại giao diện.
 */

import type { Grade } from "@/types/chat";

/** Mức gợi ý bốn cấp (Phần VII – đặc tả). */
export type HintLevel = 1 | 2 | 3 | 4;

/** Nhãn bốn cấp gợi ý. */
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
      "Gợi ý bước tiếp theo, chỉ ra phép biến đổi cần làm, không giải thay học sinh.",
  },
  {
    level: 4,
    label: "Cấp 4 – Lời giải",
    description: "Hiển thị lời giải chi tiết — chỉ khi giáo viên cho phép.",
  },
];

/** Loại câu hỏi. */
export type QuestionType = "tu_luan" | "trac_nghiem" | "dien_dau";

/** Trạng thái bước giải do AI phân loại (Phần VII.1). */
export type StepStatus =
  | "CORRECT"
  | "PARTIALLY_CORRECT"
  | "INCORRECT"
  | "NEEDS_CLARIFICATION"
  | "NOT_VERIFIED";

/** Nhãn trạng thái bước giải hiển thị cho người dùng. */
export const STEP_STATUS_LABELS: Readonly<Record<StepStatus, string>> = {
  CORRECT: "Đúng",
  PARTIALLY_CORRECT: "Đúng một phần",
  INCORRECT: "Sai",
  NEEDS_CLARIFICATION: "Cần giải thích thêm",
  NOT_VERIFIED: "Chưa kiểm chứng",
};

/** Nhãn loại lỗi sai hiển thị cho người dùng. */
export const ERROR_KIND_LABELS: Readonly<Record<string, string>> = {
  CONCEPT_ERROR: "Sai kiến thức",
  FORMULA_ERROR: "Sai công thức",
  METHOD_ERROR: "Sai phương pháp",
  ALGEBRA_ERROR: "Sai biến đổi đại số",
  CALCULATION_ERROR: "Sai tính toán",
  CONDITION_ERROR: "Sai/thiếu điều kiện",
  PRESENTATION_ERROR: "Sai trình bày",
  INCOMPLETE: "Bài làm chưa hoàn chỉnh",
};

/** Loại lỗi sai (Phần VII.2). */
export type ErrorKind =
  | "CONCEPT_ERROR"
  | "FORMULA_ERROR"
  | "METHOD_ERROR"
  | "ALGEBRA_ERROR"
  | "CALCULATION_ERROR"
  | "CONDITION_ERROR"
  | "PRESENTATION_ERROR"
  | "INCOMPLETE";

/** Cấu hình hỗ trợ AI do giáo viên thiết lập (Phần V.3). */
export interface SupportConfig {
  /** Có cho phép AI hỗ trợ hay không. */
  aiEnabled: boolean;
  /** Có cho phép gợi ý hay không. */
  hintsEnabled: boolean;
  /** Mức gợi ý tối đa mà học sinh được xem. */
  maxHintLevel: HintLevel;
  /** Có cho xem lời giải sau khi nộp bài không. */
  showSolutionAfterSubmit: boolean;
  /** Số lần làm lại tối đa. */
  maxAttempts: number;
  /** Có cho phép sửa bài sau khi nhận phản hồi không. */
  allowEditAfterFeedback: boolean;
  /** Thời điểm mở đáp án (ISO 8601) — null nghĩa là chưa mở. */
  answerOpenAt: string | null;
}

/** Trạng thái của một bài tập. */
export type AssignmentStatus = "draft" | "published" | "closed";

/** Bản nháp câu hỏi trong trình soạn thảo bài tập (Giao diện giáo viên). */
export interface QuestionDraft {
  /** ID tạm thời phía trình duyệt (không phải ID cơ sở dữ liệu). */
  id: string;
  /** ID thật trong cơ sở dữ liệu (chỉ có khi sửa bài tập đã lưu). */
  dbId?: string;
  /** Nội dung đề bài. */
  content: string;
  /** Loại câu hỏi. */
  type: QuestionType;
  /** Điểm tối đa. */
  maxScore: number;
  /** Đáp án chuẩn — chỉ lưu phía máy chủ, không gửi cho học sinh. */
  expectedAnswer: string;
  /** Lời giải tham khảo. */
  referenceSolution: string;
  /** Hướng dẫn chấm. */
  gradingGuide: string;
  /** Các lỗi sai thường gặp. */
  commonMistakes: string;
  /** Các bước giải mong đợi. */
  expectedSteps: string;
  /** Phương pháp kiểm tra kết quả. */
  checkMethod: string;
  /** Gợi ý theo bốn cấp. */
  hints: Record<HintLevel, string>;
  /** Đường dẫn ảnh đề bài trong kho lưu trữ (null nếu không có). */
  problemImagePath: string | null;
  /** Đường dẫn ảnh lời giải trong kho lưu trữ (null nếu không có). */
  solutionImagePath: string | null;
}

/** Một bước giải do học sinh nhập (Khu vực B – Bài làm). */
export interface WorkStep {
  /** ID tạm thời phía trình duyệt. */
  id: string;
  /** Nội dung bước giải. */
  content: string;
}

/** Kết quả kiểm chứng toán học (Phần VIII). */
export type VerificationStatus = "verified" | "partial" | "unverified";

/** Khối lớp áp dụng. */
export type { Grade };
