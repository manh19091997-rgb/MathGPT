/**
 * Tiện ích dùng chung cho các API Route Handler.
 */

/** Phản hồi lỗi JSON thống nhất. */
export function jsonError(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status });
}

/** Phản hồi thành công JSON. */
export function jsonOk(data: unknown, status = 200) {
  return Response.json(data, { status });
}

/**
 * Khóa định danh khách hàng cho chống lạm dụng (IP từ proxy nếu có).
 * Lưu ý: không ghi IP vào log công khai — chỉ dùng làm khóa bộ đếm.
 */
export function clientKey(request: Request, prefix: string): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || "unknown";
  return `${prefix}:${ip}`;
}
