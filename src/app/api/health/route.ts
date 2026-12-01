import { APP_NAME, APP_VERSION } from "@/config/app";

export async function GET() {
  return Response.json({
    status: "ok",
    app: APP_NAME,
    version: APP_VERSION,
    timestamp: new Date().toISOString(),
  });
}
