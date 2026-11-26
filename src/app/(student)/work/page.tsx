import Workbench from "@/components/student/Workbench";
import StageNotice from "@/components/ui/StageNotice";

/**
 * Trang làm bài của học sinh — giao diện ba khu vực:
 * A. Đề bài · B. Bài làm · C. Gia sư AI.
 *
 * Giai đoạn 1: xem trước giao diện với dữ liệu minh họa.
 */
export default function WorkPage() {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold text-blue-950">Làm bài tập</h1>
        <p className="mt-1 text-sm text-blue-700">
          Giải bài theo từng bước, gửi bước để được gia sư AI nhận xét và sửa
          lỗi.
        </p>
      </div>

      <StageNotice>
        <strong>Giai đoạn 1 – Xem trước giao diện làm bài.</strong> Thêm / sửa /
        xóa bước giải đã hoạt động ngay trên trang. Việc lưu bài, nộp bài và gia
        sư AI sẽ hoạt động từ Giai đoạn 4–5.
      </StageNotice>

      <Workbench />
    </div>
  );
}
