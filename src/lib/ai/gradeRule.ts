export const gradeRule = (grade?: number): string =>
  grade
    ? `\nKiến thức: chỉ dùng đến hết lớp ${grade} (GDPT 2018) — KHÔNG đạo hàm, tích phân, logarit, vectơ, ma trận.${grade < 9 ? " Lớp dưới 9: không phương trình bậc hai, Vi-ét, căn bậc ba." : ""}${grade < 10 ? " Lớp dưới 10: không logarit, vectơ, bất phương trình bậc hai." : ""}`
    : "";

export const lowerGradeRule = (grade?: number): string =>
  grade && grade < 9 ? gradeRule(grade) : "";
