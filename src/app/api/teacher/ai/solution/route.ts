import { z } from "zod";

import { jsonError, jsonOk } from "@/lib/api";
import { getCurrentTeacher } from "@/lib/auth/teacher";
import { generateSolutionDraft } from "@/lib/ai/vision";

const solutionSchema = z.object({
  content: z.string().trim().min(1, "Cần có đề bài để tạo lời giải").max(8000),
  grade: z.number().int().min(6).max(9).optional(),
  topic: z.string().trim().max(100).optional(),
  stream: z.boolean().optional(),
});

function failureMessage(error: unknown): string {
  return error instanceof Error
    ? `AI không tạo được lời giải: ${error.message}`
    : "AI không tạo được lời giải.";
}

const PARTIAL_INTERVAL_MS = 100;

function streamSolution(input: z.infer<typeof solutionSchema>): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      const send = (event: unknown) =>
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      let lastSent = 0;
      try {
        const solution = await generateSolutionDraft(input, (partial) => {
          const now = Date.now();
          if (now - lastSent < PARTIAL_INTERVAL_MS) return;
          lastSent = now;
          send({ partial });
        });
        send({ solution });
      } catch (error) {
        send({ error: { message: failureMessage(error) } });
      }
      controller.close();
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(request: Request) {
  const teacher = await getCurrentTeacher();
  if (!teacher) return jsonError(401, "unauthorized", "Vui lòng đăng nhập.");

  const body = await request.json().catch(() => null);
  const parsed = solutionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_input",
      parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ",
    );
  }

  if (parsed.data.stream) return streamSolution(parsed.data);

  try {
    const result = await generateSolutionDraft(parsed.data);
    return jsonOk({ solution: result });
  } catch (error) {
    return jsonError(500, "ai_failed", failureMessage(error));
  }
}
