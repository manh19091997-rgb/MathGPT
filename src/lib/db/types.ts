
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
  max_score: number;
  status: AssignmentStatus;
  ai_enabled: boolean;
  hints_enabled: boolean;
  max_hint_level: number;
  show_solution_after_submit: boolean;
  max_attempts: number;
  allow_edit_after_feedback: boolean;
  answer_open_at: string | null;
  reference_materials: Array<{ filename: string; text: string }> | null;
  content: string;
  question_type: "tu_luan" | "trac_nghiem" | "dien_dau";
  expected_answer: string;
  reference_solution: string;
  grading_guide: string;
  common_mistakes: string;
  check_method: string;
  problem_image_path: string | null;
  solution_image_path: string | null;
  hints: Record<string, string>;
  created_at: string;
  updated_at: string;
}
