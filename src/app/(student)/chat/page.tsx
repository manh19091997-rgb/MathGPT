import { redirect } from "next/navigation";

/**
 * Trang "Gia sư AI" độc lập trước đây (bản xem trước Giai đoạn 1)
 * đã được thay thế bằng khung chat hỏi đáp trực tiếp trong trang
 * làm bài (Khu vực C) — chuyển hướng về danh sách bài tập.
 */
export const instant = false;

export default function ChatPage() {
  redirect("/me");
}
