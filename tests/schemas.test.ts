import { describe, expect, it } from "vitest";

import {
  createAssignmentSchema,
  createClassSchema,
  gradeSubmissionSchema,
  hintRequestSchema,
  joinClassSchema,
  teacherLoginSchema,
  updateClassSchema,
} from "@/lib/validation/schemas";

/**
 * Kiểm thử Zod schemas — "Kiểm tra mọi dữ liệu gửi từ trình duyệt"
 * (Phần XII – đặc tả).
 */

describe("Kiểm tra dữ liệu tham gia lớp", () => {
  it("chấp nhận mã lớp và tên hợp lệ", () => {
    const result = joinClassSchema.safeParse({
      classCode: "Q9NXQH9R",
      displayName: "Nguyễn Minh Anh",
    });
    expect(result.success).toBe(true);
  });

  it("từ chối mã lớp sai định dạng", () => {
    expect(joinClassSchema.safeParse({ classCode: "abc!", displayName: "A" }).success).toBe(false);
    expect(joinClassSchema.safeParse({ classCode: "Q9N", displayName: "A" }).success).toBe(false);
    expect(joinClassSchema.safeParse({ classCode: "", displayName: "A" }).success).toBe(false);
  });

  it("từ chối tên hiển thị trống hoặc quá dài", () => {
    expect(joinClassSchema.safeParse({ classCode: "Q9NXQH9R", displayName: "  " }).success).toBe(false);
    expect(joinClassSchema.safeParse({ classCode: "Q9NXQH9R", displayName: "x".repeat(101) }).success).toBe(false);
  });
});

describe("Kiểm tra dữ liệu đăng nhập", () => {
  it("từ chối email sai định dạng", () => {
    expect(teacherLoginSchema.safeParse({ email: "khong-phai-email", password: "123" }).success).toBe(false);
  });

  it("từ chối mật khẩu trống", () => {
    expect(teacherLoginSchema.safeParse({ email: "a@b.com", password: "" }).success).toBe(false);
  });
});

describe("Kiểm tra dữ liệu lớp học", () => {
  it("chấp nhận lớp hợp lệ", () => {
    expect(createClassSchema.safeParse({ name: "7A", grade: 7 }).success).toBe(true);
  });

  it("từ chối khối lớp ngoài 6–9", () => {
    expect(createClassSchema.safeParse({ name: "7A", grade: 5 }).success).toBe(false);
    expect(createClassSchema.safeParse({ name: "7A", grade: 10 }).success).toBe(false);
  });

  it("chỉ cho phép đóng lớp (không mở lại)", () => {
    expect(updateClassSchema.safeParse({ status: "closed" }).success).toBe(true);
    expect(updateClassSchema.safeParse({ status: "active" }).success).toBe(false);
    expect(updateClassSchema.safeParse({}).success).toBe(false);
  });
});

describe("Kiểm tra dữ liệu bài tập", () => {
  const validProblem = {
    content: "Giải phương trình 3x + 5 = 20",
    type: "tu_luan" as const,
    hints: { 1: "Gợi nhớ", 2: "", 3: "", 4: "" },
  };

  it("chấp nhận bài tập hợp lệ", () => {
    const result = createAssignmentSchema.safeParse({
      classId: "71e566ff-d190-4223-b19a-2466add2aa98",
      name: "Bài 1",
      maxScore: 10,
      status: "published",
      aiEnabled: true,
      hintsEnabled: true,
      maxHintLevel: 4,
      showSolutionAfterSubmit: false,
      maxAttempts: 3,
      allowEditAfterFeedback: true,
      problem: validProblem,
    });
    expect(result.success).toBe(true);
  });

  it("từ chối bài tập thiếu đề bài", () => {
    const result = createAssignmentSchema.safeParse({
      classId: "71e566ff-d190-4223-b19a-2466add2aa98",
      name: "Bài 1",
      maxScore: 10,
      status: "draft",
      aiEnabled: true,
      hintsEnabled: true,
      maxHintLevel: 2,
      showSolutionAfterSubmit: false,
      maxAttempts: 3,
      allowEditAfterFeedback: true,
      problem: { ...validProblem, content: "" },
    });
    expect(result.success).toBe(false);
  });

  it("từ chối mảng questions kiểu cũ — mỗi bài đúng một đề", () => {
    const result = createAssignmentSchema.safeParse({
      classId: "71e566ff-d190-4223-b19a-2466add2aa98",
      name: "Bài 1",
      maxScore: 10,
      status: "draft",
      aiEnabled: true,
      hintsEnabled: true,
      maxHintLevel: 2,
      showSolutionAfterSubmit: false,
      maxAttempts: 3,
      allowEditAfterFeedback: true,
      questions: [validProblem],
    });
    expect(result.success).toBe(false);
  });

  it("từ chối mức gợi ý ngoài 1–4", () => {
    const result = createAssignmentSchema.safeParse({
      classId: "71e566ff-d190-4223-b19a-2466add2aa98",
      name: "Bài 1",
      maxScore: 10,
      status: "draft",
      aiEnabled: true,
      hintsEnabled: true,
      maxHintLevel: 5,
      showSolutionAfterSubmit: false,
      maxAttempts: 3,
      allowEditAfterFeedback: true,
      problem: validProblem,
    });
    expect(result.success).toBe(false);
  });
});

describe("Kiểm tra gợi ý và chấm điểm", () => {
  it("từ chối cấp gợi ý ngoài 1–4", () => {
    expect(hintRequestSchema.safeParse({ level: 0 }).success).toBe(false);
    expect(hintRequestSchema.safeParse({ level: 5 }).success).toBe(false);
  });

  it("từ chối điểm âm hoặc quá lớn", () => {
    expect(gradeSubmissionSchema.safeParse({ score: -1 }).success).toBe(false);
    expect(gradeSubmissionSchema.safeParse({ score: 1001 }).success).toBe(false);
    expect(gradeSubmissionSchema.safeParse({ score: 8.5, note: "Tốt" }).success).toBe(true);
  });
});
