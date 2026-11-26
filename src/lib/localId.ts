/**
 * Bộ sinh ID tạm thời ổn định cho dữ liệu phía trình duyệt
 * (khóa React, bản nháp câu hỏi, bước giải...).
 *
 * Lưu ý: đây KHÔNG phải ID dữ liệu — ID thật do cơ sở dữ liệu sinh ra
 * khi lưu (từ Giai đoạn 2 trở đi).
 *
 * Dùng bộ đếm thay vì crypto.randomUUID() vì Next.js 16 yêu cầu
 * giá trị phải ổn định khi kết xuất trang trước (prerender).
 */

let counter = 0;

/** Sinh ID tạm thời dạng `local-1`, `local-2`, ... duy nhất trong phiên. */
export function createLocalId(prefix: string): string {
  counter += 1;
  return `${prefix}-${counter}`;
}
