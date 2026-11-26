import AssignmentComposer from "@/components/teacher/AssignmentComposer";

/** Trang tạo bài tập mới (giao diện). */
export default function NewAssignmentPage() {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold text-blue-950">Tạo bài tập mới</h1>
        <p className="mt-1 text-sm text-blue-700">
          Nhập thông tin bài tập, thêm câu hỏi, đáp án chuẩn, hướng dẫn chấm và
          gợi ý bốn cấp. Đáp án chỉ lưu phía máy chủ.
        </p>
      </div>
      <AssignmentComposer />
    </div>
  );
}
