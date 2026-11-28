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

export type AssignmentStatus = "draft" | "published" | "closed";

export interface AssignmentRow {
  id: string;
  class_id: string;
  teacher_id: string;
  name: string;
  description: string;
  topic: string;
  start_at: string | null;
  due_at: string | null;
  max_score: number;
  status: AssignmentStatus;
  ai_enabled: boolean;
  hints_enabled: boolean;
  max_hint_level: number;
  show_solution_after_submit: boolean;
  max_attempts: number;
  allow_edit_after_feedback: boolean;
  answer_open_at: string | null;
  /** Tài liệu tham khảo cho AI (JSON). */
  reference_materials: Array<{ filename: string; text: string }> | null;
  created_at: string;
  updated_at: string;
}

export interface QuestionRow {
  id: string;
  assignment_id: string;
  position: number;
  content: string;
  type: "tu_luan" | "trac_nghiem" | "dien_dau";
  max_score: number;
  expected_answer: string;
  reference_solution: string;
}

export interface QuestionRubricRow {
  id: string;
  question_id: string;
  expected_steps: string;
  grading_guide: string;
  common_mistakes: string;
  check_method: string;
}

export interface QuestionHintRow {
  id: string;
  question_id: string;
  level: number;
  content: string;
}
