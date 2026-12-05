import { describe, expect, it } from "vitest";

import { aggregateErrors, type ErrorEntry } from "@/lib/errorStats";

const entry = (
  memberId: string,
  assignmentId: string,
  errorKind: string | null,
  errorLocation = "",
): ErrorEntry => ({
  memberId,
  memberName: memberId,
  assignmentId,
  assignmentName: `Bài ${assignmentId}`,
  errorKind,
  errorLocation,
});

describe("aggregateErrors", () => {
  it("đếm theo học sinh, không theo lượt bấm", () => {
    const stats = aggregateErrors([
      entry("an", "1", "CALCULATION_ERROR", "2x = 5"),
      entry("an", "1", "CALCULATION_ERROR", "2x = 5"),
      entry("an", "1", "CALCULATION_ERROR", "2x = 5"),
      entry("an", "1", "FORMULA_ERROR"),
      entry("binh", "2", "FORMULA_ERROR"),
      entry("binh", "2", null),
    ]);

    expect(stats.map((s) => [s.kind, s.students.length])).toEqual([
      ["FORMULA_ERROR", 2],
      ["CALCULATION_ERROR", 1],
    ]);
    expect(stats[1].examples).toEqual(["2x = 5"]);
    expect(stats[0].assignments).toEqual(["Bài 1", "Bài 2"]);
    expect(stats[0].students[1].assignments).toEqual(["Bài 2"]);
  });
});
