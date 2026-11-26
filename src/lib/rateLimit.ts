/**
 * Chống lạm dụng đơn giản trong bộ nhớ (rate limiting).
 *
 * Phạm vi: mỗi tiến trình máy chủ một bảng riêng. Đủ dùng cho giai
 * đoạn đầu; khi triển khai nhiều tiến trình có thể chuyển sang
 * Redis hoặc cơ sở dữ liệu mà không đổi cách gọi.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export interface RateLimitResult {
  /** true nếu yêu cầu được phép đi tiếp. */
  ok: boolean;
  /** Số giây nên chờ trước khi thử lại (0 nếu ok). */
  retryAfterSeconds: number;
}

/**
 * Kiểm tra và tăng bộ đếm cho một khóa (thường là IP + hành động).
 * @param key Khóa định danh, ví dụ "join:1.2.3.4".
 * @param limit Số lần tối đa trong một cửa sổ.
 * @param windowMs Độ rộng cửa sổ tính bằng mili giây.
 */
export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSeconds: 0 };
  }

  if (bucket.count >= limit) {
    return {
      ok: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }

  bucket.count += 1;
  return { ok: true, retryAfterSeconds: 0 };
}

/** Dọn các bucket hết hạn — gọi định kỳ nếu cần giải phóng bộ nhớ. */
export function cleanupRateLimits(): void {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}
