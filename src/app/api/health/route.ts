import { APP_NAME, APP_VERSION } from "@/config/app";

/**
 * API kiểm tra sức khỏe (health check).
 * Truy cập: GET /api/health
 * Trả về trạng thái hoạt động của máy chủ — không lộ khóa bí mật.
 */
export async function GET() {
  return Response.json({
    status: "ok",
    app: APP_NAME,
    version: APP_VERSION,
    timestamp: new Date().toISOString(),
  });
}
