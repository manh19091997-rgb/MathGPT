import ClassComposer from "@/components/teacher/ClassComposer";

/** Trang tạo lớp học mới (giao diện). */
export default function NewClassPage() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold text-blue-950">Tạo lớp mới</h1>
        <p className="mt-1 text-sm text-blue-700">
          Nhập tên lớp và chọn khối lớp. Hệ thống sẽ tạo mã tham gia cho học
          sinh.
        </p>
      </div>
      <ClassComposer />
    </div>
  );
}
