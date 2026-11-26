import { redirect } from "next/navigation";

/**
 * Trang /work trước đây là bản xem trước giao diện (Giai đoạn 1).
 * Từ Giai đoạn 4, học sinh làm bài thật tại /work/[assignmentId] —
 * trang này chuyển hướng về danh sách bài tập.
 *
 * `instant = false`: chuyển hướng là dữ liệu thời điểm yêu cầu.
 */
export const instant = false;

export default function WorkIndexPage() {
  redirect("/me");
}
