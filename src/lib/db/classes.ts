import "server-only";

import { randomInt } from "node:crypto";

import { revokeMemberSessions } from "@/lib/auth/studentSession";
import { createServiceClient } from "@/lib/supabase/server";
import type { ClassMemberRow, ClassRow } from "@/lib/db/types";

/**
 * Tầng truy cập dữ liệu lớp học.
 * MỌI hàm đều nhận teacherId và lọc theo teacher_id —
 * giáo viên không thể chạm vào lớp không thuộc quyền sở hữu.
 */

/** Bảng chữ cái sinh mã lớp (loại ký tự dễ nhầm: 0, O, 1, I, L). */
const JOIN_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const JOIN_CODE_LENGTH = 8;

/** Sinh mã tham gia ngẫu nhiên bằng CSPRNG (không tuần tự, không đoán được). */
export function generateJoinCode(): string {
  let code = "";
  for (let i = 0; i < JOIN_CODE_LENGTH; i += 1) {
    code += JOIN_CODE_ALPHABET[randomInt(JOIN_CODE_ALPHABET.length)];
  }
  return code;
}

export interface ClassWithStats extends ClassRow {
  memberCount: number;
  activeMemberCount: number;
}

/** Danh sách lớp của giáo viên kèm số học sinh. */
export async function listClassesForTeacher(
  teacherId: string,
): Promise<ClassWithStats[]> {
  const service = createServiceClient();
  const { data, error } = await service
    .from("classes")
    .select(
      "id, teacher_id, name, grade, join_code, status, created_at, class_members(id, is_active)",
    )
    .eq("teacher_id", teacherId)
    .order("created_at", { ascending: false });

  if (error) throw new Error(`Không tải được danh sách lớp: ${error.message}`);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data ?? []).map((row: any) => ({
    id: row.id,
    teacher_id: row.teacher_id,
    name: row.name,
    grade: row.grade,
    join_code: row.join_code,
    status: row.status,
    created_at: row.created_at,
    memberCount: Array.isArray(row.class_members) ? row.class_members.length : 0,
    activeMemberCount: Array.isArray(row.class_members)
      ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
        row.class_members.filter((m: any) => m.is_active).length
      : 0,
  }));
}

/**
 * Tạo lớp mới kèm mã tham gia. Nếu mã bị trùng (rất hiếm),
 * sinh lại tối đa 5 lần.
 */
export async function createClassForTeacher(
  teacherId: string,
  input: { name: string; grade: number },
): Promise<ClassRow> {
  const service = createServiceClient();

  let lastError: string | null = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const { data, error } = await service
      .from("classes")
      .insert({
        teacher_id: teacherId,
        name: input.name,
        grade: input.grade,
        join_code: generateJoinCode(),
      })
      .select("id, teacher_id, name, grade, join_code, status, created_at")
      .single();

    if (!error && data) return data;
    lastError = error?.message ?? "Lỗi không xác định";
    // Mã trùng (23505) → thử lại với mã khác; lỗi khác → dừng.
    if (error?.code !== "23505") break;
  }

  throw new Error(`Không tạo được lớp: ${lastError}`);
}

export interface ClassDetail extends ClassRow {
  members: ClassMemberRow[];
}

/**
 * Chi tiết một lớp KÈM danh sách học sinh — chỉ trả về nếu
 * lớp thuộc quyền sở hữu của giáo viên.
 */
export async function getClassDetailForTeacher(
  teacherId: string,
  classId: string,
): Promise<ClassDetail | null> {
  const service = createServiceClient();
  const { data, error } = await service
    .from("classes")
    .select(
      "id, teacher_id, name, grade, join_code, status, created_at, class_members(id, class_id, display_name, is_active, joined_at)",
    )
    .eq("id", classId)
    .eq("teacher_id", teacherId)
    .maybeSingle();

  if (error) throw new Error(`Không tải được lớp: ${error.message}`);
  if (!data) return null;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const row = data as any;
  return {
    id: row.id,
    teacher_id: row.teacher_id,
    name: row.name,
    grade: row.grade,
    join_code: row.join_code,
    status: row.status,
    created_at: row.created_at,
    members: (row.class_members ?? []) as ClassMemberRow[],
  };
}

/**
 * Cập nhật lớp (đổi tên, đổi khối, đóng lớp) — chỉ khi thuộc sở hữu.
 * Trả về false nếu không tìm thấy lớp của giáo viên này.
 */
export async function updateClassForTeacher(
  teacherId: string,
  classId: string,
  patch: { name?: string; grade?: number; status?: "active" | "closed" },
): Promise<boolean> {
  const service = createServiceClient();
  const { data, error } = await service
    .from("classes")
    .update(patch)
    .eq("id", classId)
    .eq("teacher_id", teacherId)
    .select("id");

  if (error) throw new Error(`Không cập nhật được lớp: ${error.message}`);
  return (data ?? []).length > 0;
}

/**
 * Vô hiệu hóa một học sinh trong lớp của giáo viên:
 * đánh dấu is_active = false và thu hồi toàn bộ phiên của học sinh đó.
 * Trả về false nếu học sinh không thuộc lớp của giáo viên này.
 */
export async function deactivateMemberForTeacher(
  teacherId: string,
  classId: string,
  memberId: string,
): Promise<boolean> {
  const service = createServiceClient();

  // Kiểm tra quyền sở hữu: lớp phải thuộc giáo viên và học sinh phải trong lớp.
  const { data: owned } = await service
    .from("classes")
    .select("id, class_members!inner(id)")
    .eq("id", classId)
    .eq("teacher_id", teacherId)
    .eq("class_members.id", memberId)
    .maybeSingle();

  if (!owned) return false;

  const { error } = await service
    .from("class_members")
    .update({ is_active: false })
    .eq("id", memberId)
    .eq("class_id", classId);

  if (error) throw new Error(`Không vô hiệu hóa được học sinh: ${error.message}`);

  await revokeMemberSessions(memberId);
  return true;
}
