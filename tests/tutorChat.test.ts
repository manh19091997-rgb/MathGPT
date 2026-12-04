import { describe, expect, it, vi } from "vitest";

import { saveTutorFeedback, type TutorContext } from "@/lib/db/tutor";
import { answerTutorChat } from "@/lib/tutor/chat";

vi.mock("next/server", () => ({ after: (task: () => unknown) => task() }));
vi.mock("@/lib/db/tutor", () => ({ saveTutorFeedback: vi.fn(async () => {}) }));

const problem = "Giải phương trình: 3x + 5 = 20 và kết luận nghiệm.";

const context: TutorContext = {
  problemContent: problem,
  expectedAnswer: "x = 5",
  referenceSolution: "",
  gradingGuide: "",
  commonMistakes: "",
  hints: {},
  aiEnabled: true,
  hintsEnabled: true,
  maxHintLevel: 2,
  showSolutionAfterSubmit: false,
  answerOpenAt: null,
  submitted: false,
  assignmentOpen: true,
  submissionId: "sub-1",
  answer: "3x = 15",
  referenceMaterials: [],
};

describe("answerTutorChat — lưu bài làm kèm phản hồi", () => {
  it("câu triage vẫn lưu answer của học sinh", async () => {
    const { source } = await answerTutorChat(context, {
      message: problem,
      history: [],
    });
    expect(source).toBe("triage");
    expect(saveTutorFeedback).toHaveBeenCalledWith(
      expect.objectContaining({
        submissionId: "sub-1",
        kind: "explain",
        answer: "3x = 15",
      }),
    );
  });
});
