import type { TutorFeedback } from "@/lib/ai/feedback";

export function makeFeedback(patch: Partial<TutorFeedback>): TutorFeedback {
  return {
    stepStatus: "NOT_VERIFIED",
    errorKind: null,
    comment: "",
    errorLocation: null,
    explanation: null,
    guidingQuestion: null,
    nextHint: null,
    verificationStatus: "unverified",
    ...patch,
  };
}
