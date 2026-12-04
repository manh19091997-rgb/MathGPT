import { describe, expect, it } from "vitest";

import { congruenceMismatch } from "@/lib/math/congruence";

describe("congruenceMismatch — trường hợp bằng nhau khớp các yếu tố đã nêu", () => {
  const sss = "Xét ΔABM và ΔACM có: AB = AC (gt), BM = CM (gt), AM chung";

  it("ba cạnh nhưng ghi g.c.g → sai ở dòng đó", () => {
    expect(congruenceMismatch([sss, "Do đó ΔABM = ΔACM (g.c.g)"])).toEqual({
      line: 2,
      written: "g.c.g",
      expected: "c.c.c",
    });
  });

  it("ghi đúng c.c.c → không báo", () => {
    expect(congruenceMismatch([sss, "Do đó ΔABM = ΔACM (c.c.c)"])).toBeNull();
  });

  it("hai cạnh một góc ghi c.g.c → không báo; ghi c.c.c → báo", () => {
    const sas = [
      "Xét ΔABD và ΔACD có: AB = AC (gt), góc BAD = góc CAD (gt), AD chung",
    ];
    expect(
      congruenceMismatch([...sas, "Suy ra ΔABD = ΔACD (c.g.c)"]),
    ).toBeNull();
    expect(
      congruenceMismatch([...sas, "Suy ra ΔABD = ΔACD (c.c.c)"])?.expected,
    ).toBe("c.g.c");
  });

  it("không đếm được đủ yếu tố → không đoán", () => {
    expect(
      congruenceMismatch([
        "Xét hai tam giác có các cạnh bằng nhau",
        "Nên chúng bằng nhau (g.c.g)",
      ]),
    ).toBeNull();
  });
});
