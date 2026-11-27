import { expect, test } from "@playwright/test";

/**
 * Kiểm thử toàn luồng theo tiêu chí nghiệm thu (Phần XV – đặc tả):
 *
 *  1. Giáo viên đăng nhập (đăng ký tài khoản mới).
 *  2. Giáo viên tạo lớp 7A.
 *  3. Hệ thống tạo mã lớp.
 *  4. Học sinh tham gia bằng mã lớp và tên.
 *  5. Giáo viên tạo bài phương trình 3x + 5 = 20.
 *  6. Giáo viên thiết lập bốn cấp gợi ý.
 *  7. Giáo viên xuất bản bài tập.
 *  8. Học sinh mở bài.
 *  9. Học sinh nhập bước sai: 3x = 20 + 5.
 * 10. AI nhận diện lỗi chuyển vế.
 * 11. AI đưa câu hỏi gợi mở.
 * 12. Học sinh sửa thành 3x = 20 - 5.
 * 13. AI kiểm tra và xác nhận bước đúng.
 * 14. Học sinh tiếp tục giải.
 * 15. Học sinh nộp bài.
 * 16. Hệ thống lưu toàn bộ lịch sử.
 * 17. Giáo viên xem được kết quả và quá trình làm bài.
 */

const stamp = Date.now();
const teacherEmail = `e2e-giao-vien-${stamp}@example.com`;
const teacherPassword = "MatKhauE2E123!";
const studentName = `E2E Hoc Sinh ${stamp}`;

let classCode = "";
let assignmentUrl = "";

test.describe.configure({ mode: "serial" });

test("1-3: Giáo viên đăng ký, tạo lớp 7A, nhận mã lớp", async ({ page }) => {
  // 1. Đăng ký tài khoản giáo viên (trang đăng nhập → Đăng ký).
  await page.goto("/login");
  await page.getByRole("button", { name: "Chưa có tài khoản?" }).click();
  await page.getByLabel("Tên hiển thị").fill("Giao Vien E2E");
  await page.getByLabel("Email").fill(teacherEmail);
  await page.getByLabel("Mật khẩu").fill(teacherPassword);
  await page.getByRole("button", { name: "Đăng ký", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();

  // 2. Tạo lớp 7A.
  await page.goto("/classes/new");
  await page.getByLabel("Tên lớp").fill(`7A E2E ${stamp}`);
  await page.getByRole("button", { name: "7", exact: true }).click();
  const [response] = await Promise.all([
    page.waitForResponse(
      (res) =>
        res.url().includes("/api/teacher/classes") &&
        res.request().method() === "POST",
    ),
    page.getByRole("button", { name: "Tạo lớp", exact: true }).click(),
  ]);
  expect(response.status()).toBe(201);

  // 3. Trang lớp hiển thị mã tham gia.
  await expect(page).toHaveURL(/\/classes\/[0-9a-f-]+$/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Mã tham gia" })).toBeVisible();
  const codeText = await page
    .locator("p.tracking-\\[0\\.3em\\]")
    .innerText();
  classCode = codeText.trim();
  expect(classCode).toMatch(/^[A-Z2-9]{8}$/);
});

test("4: Học sinh tham gia bằng mã lớp và tên", async ({ page }) => {
  await page.goto(`/join?code=${classCode}`);
  await expect(page.getByLabel("Mã lớp")).toHaveValue(classCode);
  await page.getByLabel("Tên hiển thị").fill(studentName);
  await page.getByRole("button", { name: "Tham gia lớp" }).click();
  await expect(page.getByText(`Xin chào, ${studentName}`)).toBeVisible();
});

test("5-7: Giáo viên tạo bài 3x + 5 = 20 với 4 cấp gợi ý và xuất bản", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(teacherEmail);
  await page.getByLabel("Mật khẩu").fill(teacherPassword);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();

  await page.goto("/assignments/new");
  await page.getByLabel("Tên bài tập").fill(`PT 3x+5=20 E2E ${stamp}`);
  await page.getByLabel("Chủ đề").fill("Đại số – Phương trình bậc nhất");
  await page.getByLabel("Nội dung đề bài").fill("Giải phương trình: 3x + 5 = 20");
  await page.getByLabel("Đáp án chuẩn").fill("x = 5");

  // 6. Bốn cấp gợi ý.
  await page.getByRole("textbox", { name: /Cấp 1 – Gợi nhớ/ }).fill("Nhớ quy tắc chuyển vế: đổi dấu số hạng.");
  await page.getByRole("textbox", { name: /Cấp 2 – Định hướng/ }).fill("Muốn tìm x, ta cần cô lập x ở một vế.");
  await page.getByRole("textbox", { name: /Cấp 3 – Gợi ý thao tác/ }).fill("Chuyển 5 sang vế phải rồi chia hai vế cho 3.");
  await page.getByRole("textbox", { name: /Cấp 4 – Lời giải/ }).fill("Lời giải: 3x = 20 - 5 = 15 nên x = 5.");

  // 7. Xuất bản.
  await page.getByRole("button", { name: "Duyệt và xuất bản" }).click();
  await expect(page.getByText("Đã giao", { exact: true })).toBeVisible();
  assignmentUrl = page.url();
});

test("8-11: Học sinh mở bài, nhập bước sai → AI nhận diện lỗi chuyển vế", async ({ page }) => {
  await page.goto(`/join?code=${classCode}`);
  await page.getByLabel("Tên hiển thị").fill(`${studentName} 2`);
  await page.getByRole("button", { name: "Tham gia lớp" }).click();

  await page.getByText(/PT 3x\+5=20 E2E/).first().click();
  await expect(page.getByText("Giải phương trình: 3x + 5 = 20")).toBeVisible();

  // 9. Bước sai chuyển vế.
  await page.locator("ol li textarea").first().fill("3x = 20 + 5");
  await page.getByRole("button", { name: "Gửi bước để nhận xét" }).first().click();

  // 10-11. AI nhận diện lỗi + câu hỏi dẫn dắt.
  const tutor = page.getByRole("region", { name: "Gia sư AI" });
  await expect(tutor.getByText("Nhận xét", { exact: true })).toBeVisible({
    timeout: 60_000,
  });
  await expect(tutor.getByText("Sai", { exact: true }).first()).toBeVisible();
  await expect(
    tutor.getByText(/chuyển vế|đổi dấu|giữ nguyên/i).first(),
  ).toBeVisible();
  await expect(tutor.getByText("Câu hỏi dẫn dắt", { exact: true })).toBeVisible();
});

test("12-15: Sửa bước đúng, tiếp tục giải, nộp bài", async ({ page }) => {
  await page.goto(`/join?code=${classCode}`);
  await page.getByLabel("Tên hiển thị").fill(`${studentName} 3`);
  await page.getByRole("button", { name: "Tham gia lớp" }).click();
  await page.getByText(/PT 3x\+5=20 E2E/).first().click();

  // Bước 1 đúng ngay từ đầu (chuyển vế đúng) → xác nhận CORRECT.
  await page.locator("ol li textarea").first().fill("3x = 20 - 5");
  await page.getByRole("button", { name: "Gửi bước để nhận xét" }).first().click();
  const tutor = page.getByRole("region", { name: "Gia sư AI" });
  await expect(tutor.getByText("Nhận xét", { exact: true })).toBeVisible({
    timeout: 60_000,
  });
  await expect(tutor.getByText("Đúng", { exact: true }).first()).toBeVisible();

  // 14. Thêm bước 2.
  await page.getByRole("button", { name: "+ Thêm bước" }).click();
  await page.locator("ol li textarea").nth(1).fill("x = 5");
  await page.getByLabel(/Đáp số/).fill("x = 5");

  // 15. Lưu và nộp bài.
  await page.getByRole("button", { name: "Lưu tiến độ" }).click();
  await expect(page.getByText("Đã lưu tiến độ!")).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByText("đã nộp bài thành công", { exact: false })).toBeVisible({
    timeout: 30_000,
  });
});

test("16-17: Lịch sử được lưu — giáo viên xem báo cáo và quá trình", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(teacherEmail);
  await page.getByLabel("Mật khẩu").fill(teacherPassword);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();

  // 17a. Báo cáo bài tập.
  const reportUrl = assignmentUrl.replace(/\/assignments\/([^/]+)$/, "/assignments/$1/report");
  await page.goto(reportUrl);
  await expect(page.getByText("Tiến độ từng học sinh")).toBeVisible();
  await expect(page.getByText(`${studentName} 3`)).toBeVisible();

  // 17b. Quá trình làm bài của học sinh.
  await page.getByRole("link", { name: "Xem quá trình →" }).last().click();
  await expect(page.getByText("Kiến thức cần ôn tập")).toBeVisible();
  await expect(page.getByText("3x = 20 - 5")).toBeVisible();
  await expect(page.getByText("Điểm chính thức")).toBeVisible();
});
