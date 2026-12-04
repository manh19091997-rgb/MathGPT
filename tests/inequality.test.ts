import { describe, expect, it } from "vitest";

import { inequalityNotes } from "@/lib/math/inequality";

const q = "Giải bất phương trình: 2x - 3 > 5";

describe("inequalityNotes — kiểm từng dòng bất phương trình bậc nhất", () => {
  it("bài đúng → mọi dòng ĐÚNG", () => {
    const notes = inequalityNotes(
      [
        "2x > 5 + 3",
        "2x > 8",
        "x > 4",
        "Vậy nghiệm của bất phương trình là x > 4",
      ],
      q,
    );
    expect(notes).toHaveLength(4);
    expect(notes.every((n) => n.includes("ĐÚNG"))).toBe(true);
  });

  it("chuyển vế không đổi dấu → SAI ở dòng 1", () => {
    const notes = inequalityNotes(["2x > 5 - 3", "2x > 2", "x > 1"], q);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatch(/^Dòng 1: SAI.*số hạng/);
  });

  it("chia số âm phải đổi chiều", () => {
    const neg = "Giải bất phương trình: -2x + 1 > 7";
    expect(
      inequalityNotes(["-2x > 6", "x < -3"], neg).every((n) =>
        n.includes("ĐÚNG"),
      ),
    ).toBe(true);
    expect(inequalityNotes(["-2x > 6", "x > -3"], neg)[1]).toMatch(
      /^Dòng 2: SAI.*chiều bất phương trình \(nhân/,
    );
  });

  it("đề không phải bất phương trình → không ghi chú", () => {
    expect(
      inequalityNotes(["3x = 15"], "Giải phương trình: 3x + 5 = 20"),
    ).toEqual([]);
  });
});
