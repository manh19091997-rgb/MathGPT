import { getCurrentTeacher } from "@/lib/auth/teacher";
import { getCurrentStudent } from "@/lib/auth/studentSession";
import { createServiceClient } from "@/lib/supabase/server";
import { getImage } from "@/lib/storage";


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

  const service = createServiceClient();
  const { data: assignment } = await service
    .from("assignments")
    .select(
      `id, class_id, teacher_id, show_solution_after_submit, answer_open_at,
       problem_image_path, solution_image_path`,
    )
    .or(`problem_image_path.eq.${path},solution_image_path.eq.${path}`)
    .maybeSingle();

  if (!assignment) {
    if (teacher) return serveImage(image);
    return new Response("Không có quyền xem ảnh này", { status: 403 });
  }

  if (teacher && assignment.teacher_id === teacher.id) {
    return serveImage(image);
  }

  if (student && student.classId === assignment.class_id) {
    if (assignment.problem_image_path === path) {
      return serveImage(image);
    }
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
