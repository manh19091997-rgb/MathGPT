import ChatWindow from "@/components/chat/ChatWindow";
import StageNotice from "@/components/ui/StageNotice";

/**
 * Trang thử nghiệm giao diện gia sư AI (bản Giai đoạn 1 cũ, được giữ lại).
 * Khu vực chat này sẽ trở thành "Khu vực C – Gia sư AI" trong trang làm bài.
 */
export default function ChatPreviewPage() {
  return (
    <div className="flex flex-1 flex-col gap-4">
      <h1 className="text-2xl font-bold text-blue-950">Gia sư AI – xem trước</h1>
      <StageNotice>
        <strong>Xem trước giao diện gia sư AI.</strong> Đây là bản thử nghiệm
        giao diện — ô chat chưa kết nối bộ não AI. Gia sư AI thật sự (phân tích
        từng bước, phát hiện lỗi, gợi ý 4 cấp) sẽ hoạt động từ Giai đoạn 5.
      </StageNotice>
      <ChatWindow />
    </div>
  );
}
