
export type Grade = 6 | 7 | 8 | 9;

export type TutorMode = "socrates" | "detailed";

export type MessageRole = "user" | "assistant" | "system";

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: string;
}

export type VerificationStatus = "verified" | "partial" | "unverified";
