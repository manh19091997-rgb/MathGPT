import { createServiceClient } from "@/lib/supabase/server";

export async function GET() {
  const { error } = await createServiceClient()
    .from("classes")
    .select("id")
    .limit(1);

  if (error) {
    console.error("keep-alive query failed:", error.message);
    return Response.json({ status: "error" }, { status: 500 });
  }

  return Response.json({ status: "ok" });
}
