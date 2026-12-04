import { describe, expect, it } from "vitest";

import { lineFacts } from "@/lib/tutor/facts";

describe("lineFacts — sự thật kiểm bằng máy cho AI", () => {
  const fn = "Cho hàm số y = 2x - 1. Tính giá trị của y khi x = 3.";

  it("chuỗi phép tính đúng / sai trong một dòng", () => {
    expect(lineFacts(["y = 2.3 - 1", "y = 6 - 1 = 5"], fn)).toContain(
      "Dòng 2: ĐÚNG — các phép tính số trong dòng đều đúng.",
    );
    expect(lineFacts(["y = 6 - 1 = 7"], fn)[0]).toMatch(/^Dòng 1: SAI/);
  });

  it("dấu chấm giữa hai số đọc là phép nhân", () => {
    expect(lineFacts(["y = 2.3 - 1 = 5"], fn)[0]).toMatch(/^Dòng 1: ĐÚNG/);
  });

  it("bài đố dừng ở giá trị ẩn → ghi chú chưa hoàn thành", () => {
    const facts = lineFacts(
      ["Gọi số cần tìm là x", "3x + 5 = 20", "3x = 15", "x = 5"],
      "Tìm một số, biết rằng nếu nhân số đó với 3 rồi cộng thêm 5 thì được 20.",
    );
    expect(facts.some((f) => f.startsWith("Bài CHƯA HOÀN THÀNH"))).toBe(true);
  });

  it("ghi sai trường hợp bằng nhau → ghi chú lỗi, không kèm chưa hoàn thành", () => {
    const facts = lineFacts(
      [
        "Xét ΔABM và ΔACM có: AB = AC (gt), BM = CM (gt), AM chung",
        "Do đó ΔABM = ΔACM (g.c.g)",
      ],
      "Cho tam giác ABC cân tại A, M là trung điểm của BC. Chứng minh AM vuông góc với BC.",
    );
    expect(facts.some((f) => f.includes("c.c.c"))).toBe(true);
    expect(facts.some((f) => f.startsWith("Bài CHƯA HOÀN THÀNH"))).toBe(false);
  });
});
