import type { Grade, TutorMode } from "@/types/chat";

/** Tên sản phẩm. */
export const APP_NAME = "MathGPT";

/** Phiên bản sản phẩm. */
export const APP_VERSION = "1.0.0";

/** Mô tả ngắn (dùng cho tiêu đề trang). */
export const APP_DESCRIPTION =
  "Gia sư Toán AI cho học sinh THCS Việt Nam — hướng dẫn hiểu bài, giải từng bước và kiểm tra bài làm.";

/** Danh sách khối lớp được hỗ trợ. */
export const GRADES: readonly Grade[] = [6, 7, 8, 9];

/** Nhãn hiển thị cho từng chế độ gia sư. */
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
    description: "Trình bày từng bước giải thích rõ ràng",
  },
];

/** Giới hạn số ký tự của một câu hỏi (chống gửi nội dung quá lớn). */
export const MAX_INPUT_LENGTH = 2000;

/** Giới hạn số tin nhắn trong một phiên hội thoại. */
export const MAX_MESSAGES_PER_SESSION = 100;
