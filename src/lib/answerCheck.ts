const MAX_ANSWER_LENGTH = 120;
const MAX_ANSWER_LINES = 3;

export function isLongExpectedAnswer(answer: string): boolean {
  const trimmed = answer.trim();
  const lines = trimmed.split("\n").filter((line) => line.trim() !== "");
  return trimmed.length > MAX_ANSWER_LENGTH || lines.length > MAX_ANSWER_LINES;
}
