import type { Grade, TutorMode } from "@/types/chat";

export const APP_NAME = "MathGPT";

export const APP_VERSION = "1.0.0";

export const APP_DESCRIPTION =
  "Gia sư Toán AI cho học sinh THCS Việt Nam — hướng dẫn hiểu bài, đọc bài làm và kiểm tra kết quả.";

export const GRADES: readonly Grade[] = [6, 7, 8, 9];

export const TUTOR_MODES: ReadonlyArray<{
  value: TutorMode;
  label: string;
  description: string;
}> = [
  {
    value: "socrates",
    label: "Gợi mở (Socrates)",
    description: "Đặt câu hỏi dẫn dắt, giúp em tự tìm ra lời giải",
  },
  {
    value: "detailed",
    label: "Giải chi tiết",
    description: "Giải thích rõ ràng, dễ hiểu",
  },
];

export const MAX_INPUT_LENGTH = 2000;

export const MAX_MESSAGES_PER_SESSION = 100;
