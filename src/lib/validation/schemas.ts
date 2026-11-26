import { z } from "zod";

/**
 * Zod schemas kiểm tra MỌI dữ liệu gửi từ trình duyệt.
 * Không tin bất kỳ trường nào từ phía khách hàng.
 */

/** Tên hiển thị chung (lớp, học sinh). */
const displayNameSchema = z
  .string()
  .trim()
  .min(1, "Tên không được để trống")
  .max(100, "Tên tối đa 100 ký tự");

/** Tên lớp. */
export const classNameSchema = z
  .string()
  .trim()
  .min(1, "Tên lớp không được để trống")
  .max(100, "Tên lớp tối đa 100 ký tự");

/** Khối lớp 6–9. */
export const gradeSchema = z
  .number({ message: "Khối lớp không hợp lệ" })
  .int("Khối lớp phải là số nguyên")
  .min(6, "Khối lớp từ 6 đến 9")
  .max(9, "Khối lớp từ 6 đến 9");

/** Đăng ký tài khoản giáo viên. */
export const teacherSignupSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Email không hợp lệ")
    .max(254, "Email quá dài"),
  password: z
    .string()
    .min(8, "Mật khẩu phải có ít nhất 8 ký tự")
    .max(128, "Mật khẩu tối đa 128 ký tự"),
  displayName: displayNameSchema,
});

/** Đăng nhập giáo viên. */
export const teacherLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email không hợp lệ"),
  password: z.string().min(1, "Vui lòng nhập mật khẩu").max(128),
});

/** Tạo lớp học. */
export const createClassSchema = z.object({
  name: classNameSchema,
  grade: gradeSchema,
});

/** Cập nhật lớp học (đổi tên, đổi khối, đóng lớp). */
export const updateClassSchema = z
  .object({
    name: classNameSchema.optional(),
    grade: gradeSchema.optional(),
    status: z
      .enum(["active", "closed"], {
        message: "Trạng thái không hợp lệ",
      })
      .optional(),
  })
  .refine(
    (value) =>
      value.name !== undefined ||
      value.grade !== undefined ||
      value.status !== undefined,
    { message: "Không có thay đổi nào" },
  )
  .refine(
    (value) => {
      // Chỉ cho phép đổi trạng thái sang "closed" (đóng lớp).
      return value.status === undefined || value.status === "closed";
    },
    { message: "Chỉ có thể đóng lớp" },
  );

/** Mã tham gia lớp. */
export const joinCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z2-9]{6,12}$/, "Mã lớp không hợp lệ");

/** Học sinh tham gia lớp. */
export const joinClassSchema = z.object({
  classCode: joinCodeSchema,
  displayName: displayNameSchema,
});
