import { jsonError, jsonOk } from "@/lib/api";
import { getCurrentTeacher } from "@/lib/auth/teacher";
import {
  ALLOWED_TYPES,
  MAX_IMAGE_BYTES,
  uploadImage,
} from "@/lib/storage";

/**
 * Giáo viên tải ảnh bài tập / ảnh lời giải lên.
 * POST /api/teacher/uploads  (multipart/form-data, trường "image")
 *
 * Ảnh lưu trong kho RIÊNG TƯ — không ai xem trực tiếp được;
 * việc hiển thị đi qua /api/images có kiểm tra quyền.
 */
export async function POST(request: Request) {
  const teacher = await getCurrentTeacher();
  if (!teacher) return jsonError(401, "unauthorized", "Vui lòng đăng nhập.");

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError(400, "invalid_input", "Dữ liệu tải lên không hợp lệ.");
  }

  const file = form.get("image");
  if (!(file instanceof File)) {
    return jsonError(400, "invalid_input", "Vui lòng chọn một tệp ảnh.");
  }

  if (!ALLOWED_TYPES[file.type]) {
    return jsonError(
      400,
      "invalid_type",
      "Chỉ chấp nhận ảnh PNG, JPG hoặc WebP.",
    );
  }

  if (file.size > MAX_IMAGE_BYTES) {
    return jsonError(400, "too_large", "Ảnh quá lớn (tối đa 8MB).");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  try {
    const path = await uploadImage(buffer, file.type);
    return jsonOk({ path }, 201);
  } catch (error) {
    return jsonError(
      500,
      "upload_failed",
      error instanceof Error ? error.message : "Không tải được ảnh.",
    );
  }
}
