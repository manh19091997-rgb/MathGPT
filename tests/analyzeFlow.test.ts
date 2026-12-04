import { beforeEach, describe, expect, it, vi } from "vitest";

import type { CurrentStudent } from "@/lib/auth/studentSession";
import { analyzeStudentAnswer } from "@/lib/tutor/analyze";
import {
  countWrongFeedbacks,
  getSubmissionId,
  getTutorContext,
  saveTutorFeedback,
  type TutorContext,
} from "@/lib/db/tutor";
import { saveProgressForStudent } from "@/lib/db/submissions";

vi.mock("@/lib/db/tutor", () => ({
  countWrongFeedbacks: vi.fn(),
  getSubmissionId: vi.fn(),
  getTutorContext: vi.fn(),
  saveTutorFeedback: vi.fn(),
}));

vi.mock("next/server", () => ({
  after: (task: () => unknown) => task(),
}));

vi.mock("@/lib/db/submissions", () => ({
  saveProgressForStudent: vi.fn(),
}));

const student: CurrentStudent = {
  memberId: "m1",
  displayName: "Hoc Sinh Test",
  classId: "c1",
  className: "9a",
  classStatus: "active",
};

function makeContext(overrides: Partial<TutorContext> = {}): TutorContext {
  return {
    problemContent: "Giải phương trình: 3x + 5 = 20",
    expectedAnswer: "x = 5",
    referenceSolution: "3x = 15 nên x = 5",
    gradingGuide: "",
    commonMistakes: "",
    hints: { 1: "", 2: "", 3: "", 4: "" },
    aiEnabled: true,
    hintsEnabled: true,
    maxHintLevel: 3,
    showSolutionAfterSubmit: false,
    answerOpenAt: null,
    submitted: false,
    assignmentOpen: true,
    submissionId: "sub-1",
    answer: "",
    referenceMaterials: [],
    ...overrides,
  };
}

describe("thứ tự và luồng của analyzeStudentAnswer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.OPENAI_API_KEY;
    vi.mocked(countWrongFeedbacks).mockResolvedValue(0);
    vi.mocked(saveTutorFeedback).mockResolvedValue(undefined);
    vi.mocked(getSubmissionId).mockResolvedValue("sub-new");
    vi.mocked(saveProgressForStudent).mockResolvedValue("ok");
  });

  it("học sinh đã nộp → trả already_submitted, không lưu tiến độ", async () => {
    vi.mocked(getTutorContext).mockResolvedValue(
      makeContext({ submitted: true }),
    );

    const result = await analyzeStudentAnswer(student, {
      assignmentId: "a1",
      answer: "3x = 15 nên x = 5",
    });

    expect(result).toEqual({ ok: false, reason: "already_submitted" });
    expect(saveProgressForStudent).not.toHaveBeenCalled();
    expect(saveTutorFeedback).not.toHaveBeenCalled();
  });

  it("bài đã đóng → assignment_unavailable, không lưu tiến độ", async () => {
    vi.mocked(getTutorContext).mockResolvedValue(
      makeContext({ assignmentOpen: false }),
    );

    const result = await analyzeStudentAnswer(student, {
      assignmentId: "a1",
      answer: "3x = 15 nên x = 5",
    });

    expect(result).toEqual({ ok: false, reason: "assignment_unavailable" });
    expect(saveProgressForStudent).not.toHaveBeenCalled();
  });

  it("race đã nộp khi save chạy nền → không lưu feedback", async () => {
    vi.mocked(getTutorContext).mockResolvedValue(makeContext());
    vi.mocked(saveProgressForStudent).mockResolvedValue("already_submitted");

    const result = await analyzeStudentAnswer(student, {
      assignmentId: "a1",
      answer: "3x = 15 nên x = 5",
    });

    expect(result).toEqual({ ok: false, reason: "already_submitted" });
    expect(saveTutorFeedback).not.toHaveBeenCalled();
  });

  it("luồng chính → lưu feedback với submissionId lấy từ context", async () => {
    vi.mocked(getTutorContext).mockResolvedValue(makeContext());

    const result = await analyzeStudentAnswer(student, {
      assignmentId: "a1",
      answer: "3x = 15 nên x = 5",
    });

    expect(result.ok).toBe(true);
    expect(saveTutorFeedback).toHaveBeenCalledWith(
      expect.objectContaining({
        submissionId: "sub-1",
        answer: "3x = 15 nên x = 5",
      }),
    );
    expect(getSubmissionId).not.toHaveBeenCalled();
  });

  it("học sinh lần đầu chưa có submission → lấy id sau khi save xong", async () => {
    vi.mocked(getTutorContext).mockResolvedValue(
      makeContext({ submissionId: null }),
    );

    const result = await analyzeStudentAnswer(student, {
      assignmentId: "a1",
      answer: "3x = 15 nên x = 5",
    });

    expect(result.ok).toBe(true);
    expect(saveProgressForStudent).toHaveBeenCalled();
    expect(saveTutorFeedback).toHaveBeenCalledWith(
      expect.objectContaining({ submissionId: "sub-new" }),
    );
  });

  it("countWrong lỗi → vẫn lưu được bài làm và trả feedback", async () => {
    vi.mocked(getTutorContext).mockResolvedValue(makeContext());
    vi.mocked(countWrongFeedbacks).mockRejectedValue(new Error("db down"));

    const result = await analyzeStudentAnswer(student, {
      assignmentId: "a1",
      answer: "3x = 15\nx = 7",
    });

    expect(countWrongFeedbacks).toHaveBeenCalled();
    expect(result.ok).toBe(true);
    expect(saveTutorFeedback).toHaveBeenCalledWith(
      expect.objectContaining({ submissionId: "sub-1" }),
    );
  });

  it("chưa có submission → không đếm lỗi lặp, không chờ save trước AI", async () => {
    vi.mocked(getTutorContext).mockResolvedValue(
      makeContext({ submissionId: null }),
    );

    const result = await analyzeStudentAnswer(student, {
      assignmentId: "a1",
      answer: "3x = 15\nx = 7",
    });

    expect(result.ok).toBe(true);
    expect(countWrongFeedbacks).not.toHaveBeenCalled();
  });
});
