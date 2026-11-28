import { getCurrentTeacher } from "@/lib/auth/teacher";
import { getCurrentStudent } from "@/lib/auth/studentSession";
import { createServiceClient } from "@/lib/supabase/server";
import { getImage } from "@/lib/storage";

/**
 * Phục vụ ảnh bài tập / ảnh lời giải CÓ KIỂM TRA QUYỀN.
 * GET /api/images/[...đường-dẫn]
 *
 * Quy tắc:
 * - Giáo viên chủ sở hữu bài tập: xem được mọi ảnh.
 * - Học sinh trong lớp: xem được ẢNH ĐỀ BÀI.
 * - ẢNH LỜI GIẢI: học sinh chỉ xem khi đã nộp bài và giáo viên cho
 *   phép xem lời giải, HOẶC đã tới thời điểm mở đáp án.
 * - Ảnh chưa gắn vào câu hỏi: chỉ giáo viên đã đăng nhập xem được
 *   (ảnh đang soạn thảo).
 */

export async function GET(
  _request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path: segments } = await context.params;
  const path = segments.join("/");

  const image = await getImage(path);
  if (!image) {
    return new Response("Không tìm thấy ảnh", { status: 404 });
  }

  const teacher = await getCurrentTeacher();
  const student = await getCurrentStudent();

  if (!teacher && !student) {
    return new Response("Chưa đăng nhập", { status: 401 });
  }

  // Tìm câu hỏi đang dùng ảnh này (nếu có).
  const service = createServiceClient();
  const { data: question } = await service
    .from("questions")
    .select(
      `id,
       problem_image_path, solution_image_path,
       assignments!inner(id, class_id, teacher_id, show_solution_after_submit, answer_open_at)`,
    )
    .or(`problem_image_path.eq.${path},solution_image_path.eq.${path}`)
    .maybeSingle();

  // Ảnh chưa gắn vào câu hỏi (đang soạn thảo) — chỉ giáo viên xem được.
  if (!question) {
    if (teacher) return serveImage(image);
    return new Response("Không có quyền xem ảnh này", { status: 403 });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const assignment = question.assignments as any;
  const isProblemImage = question.problem_image_path === path;

  // Giáo viên chủ sở hữu: xem mọi ảnh của bài tập mình.
  if (teacher && assignment.teacher_id === teacher.id) {
    return serveImage(image);
  }

  // Học sinh trong lớp.
  if (student && student.classId === assignment.class_id) {
    if (isProblemImage) return serveImage(image);

    // Ảnh lời giải: chỉ khi đạt điều kiện mở đáp án.
    const submitted = studentSubmitted(student.memberId, assignment.id);
    const now = Date.now();
    const answerOpen =
      assignment.answer_open_at &&
      new Date(assignment.answer_open_at).getTime() <= now;
    const canSeeSolution =
      answerOpen ||
      (assignment.show_solution_after_submit && (await submitted));

    if (canSeeSolution) return serveImage(image);
  }

  return new Response("Không có quyền xem ảnh này", { status: 403 });
}

function serveImage(image: { buffer: Buffer; contentType: string }) {
  return new Response(new Uint8Array(image.buffer), {
    headers: {
      "Content-Type": image.contentType,
      "Cache-Control": "private, max-age=3600",
    },
  });
}

/** Học sinh đã nộp bài tập này chưa? */
async function studentSubmitted(
  memberId: string,
  assignmentId: string,
): Promise<boolean> {
  const service = createServiceClient();
  const { data } = await service
    .from("submissions")
    .select("id, status")
    .eq("member_id", memberId)
    .eq("assignment_id", assignmentId)
    .in("status", ["submitted", "graded"])
    .maybeSingle();
  return Boolean(data);
}
