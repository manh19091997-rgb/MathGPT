/**
 * Các kiểu dữ liệu dùng chung cho tính năng hội thoại.
 * Được sử dụng bởi giao diện chat (Giai đoạn 1)
 * và API chat (Giai đoạn 2).
 */

/** Khối lớp học được hỗ trợ (THCS). */
export type Grade = 6 | 7 | 8 | 9;

/** Chế độ gia sư. */
export type TutorMode = "socrates" | "detailed";

/** Vai trò của một tin nhắn trong hội thoại. */
export type MessageRole = "user" | "assistant" | "system";

/** Một tin nhắn trong hội thoại. */
export interface ChatMessage {
  /** Định danh duy nhất của tin nhắn. */
  id: string;
  /** Vai trò: người học, gia sư hoặc thông báo hệ thống. */
  role: MessageRole;
  /** Nội dung tin nhắn. */
  content: string;
  /** Thời điểm tạo (ISO 8601). */
  createdAt: string;
}

/** Trạng thái kiểm chứng kết quả (dùng từ Giai đoạn 3). */
export type VerificationStatus = "verified" | "partial" | "unverified";
