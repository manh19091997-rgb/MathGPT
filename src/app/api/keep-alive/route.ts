import { createServiceClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const supabase = createServiceClient();
  const isCron = request.headers.get("user-agent")?.startsWith("vercel-cron");
  const now = new Date().toISOString();

  const { error } = isCron
    ? await supabase
        .from("keep_alive_log")
        .upsert({ run_date: now.slice(0, 10), ran_at: now })
    : await supabase.from("classes").select("id").limit(1);

  if (error) {
    console.error("keep-alive query failed:", error.message);
    return Response.json({ status: "error" }, { status: 500 });
  }

  return Response.json({ status: "ok" });
}
