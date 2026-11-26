/** Kiểu dữ liệu các bản ghi cơ sở dữ liệu (Phase 2). */

export interface TeacherProfileRow {
  id: string;
  display_name: string;
  created_at: string;
}

export interface ClassRow {
  id: string;
  teacher_id: string;
  name: string;
  grade: number;
  join_code: string;
  status: "active" | "closed";
  created_at: string;
}

export interface ClassMemberRow {
  id: string;
  class_id: string;
  display_name: string;
  is_active: boolean;
  joined_at: string;
}

export interface StudentSessionRow {
  id: string;
  member_id: string;
  token_hash: string;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
}
