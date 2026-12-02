import { expect, test } from "@playwright/test";

const stamp = Date.now();
const teacherEmail = `e2e-sign-${stamp}@example.com`;
const teacherPassword = "MatKhauE2E123!";
const studentName = `E2E Sign ${stamp}`;
const className = `7A Sign ${stamp}`;
const assignmentName = `He 5x E2E ${stamp}`;
const problemText =
  "Giải hệ phương trình sau bằng phương pháp cộng đại số: 3x + 2y = 6 và 2x - 2y = 14";

let classCode = "";
let assignmentId = "";

test.describe.configure({ mode: "serial" });

test("1: tạo lớp + bài đề hệ", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Chưa có tài khoản?" }).click();
  await page.getByLabel("Tên hiển thị").fill("Giao Vien Sign");
  await page.getByLabel("Email").fill(teacherEmail);
  await page.getByLabel("Mật khẩu").fill(teacherPassword);
  await page.getByRole("button", { name: "Đăng ký", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible({
    timeout: 20_000,
  });

  await page.goto("/classes/new");
  await page.getByLabel("Tên lớp").fill(className);
  await page
    .getByRole("group", { name: "Chọn khối lớp" })
    .getByRole("button", { name: "7", exact: true })
    .click();
  const [classResponse] = await Promise.all([
    page.waitForResponse(
      (res) =>
        res.url().includes("/api/teacher/classes") &&
        res.request().method() === "POST",
    ),
    page.getByRole("button", { name: "Tạo lớp", exact: true }).click(),
  ]);
  expect(classResponse.status()).toBe(201);
  await expect(page).toHaveURL(/\/classes\/[0-9a-f-]+$/, { timeout: 20_000 });
  classCode = (
    await page.locator("p.tracking-\\[0\\.3em\\]").innerText()
  ).trim();

  await page.goto("/assignments/new");
  await page.getByLabel("Tên bài tập").fill(assignmentName);
  await page.locator('[aria-label="Nội dung đề bài"]').fill(problemText);
  await page.locator('[aria-label="Đáp án chuẩn"]').fill("x = 4, y = -3");
  await page
    .locator('[aria-label="Lời giải tham khảo"]')
    .fill("Cộng hai phương trình: 5x = 20 nên x = 4; thay vào được y = -3");
  const [createResponse] = await Promise.all([
    page.waitForResponse(
      (res) =>
        res.url().includes("/api/teacher/assignments") &&
        res.request().method() === "POST",
    ),
    page
      .getByRole("button", { name: "Duyệt và xuất bản", exact: true })
      .click(),
  ]);
  expect(createResponse.status()).toBe(201);
  await expect(page).toHaveURL(/\/assignments\/[0-9a-f-]+$/, { timeout: 20_000 });
  assignmentId = new URL(page.url()).pathname.split("/").pop() ?? "";
});

test("2: '5x = +20' được chấm đúng, không bị phán oan", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(`/join?code=${classCode}`);
  await page.getByLabel("Tên hiển thị").fill(studentName);
  await page.getByRole("button", { name: "Tham gia lớp", exact: true }).click();
  await expect(page).toHaveURL(/\/me$/, { timeout: 20_000 });

  await page.goto(`/work/${assignmentId}`);
  await page
    .getByRole("button", { name: /Bắt đầu làm bài/ })
    .click();
  await page
    .getByRole("textbox", { name: "Bài làm của em" })
    .fill("5x = +20");
  await page
    .getByRole("region", { name: "Bài làm" })
    .getByRole("button", { name: "Gửi để nhận xét" })
    .click();

  const tutorPanel = page.getByRole("region", { name: "Gia sư AI" });
  await expect(tutorPanel.getByText("Nhận xét", { exact: true })).toBeVisible({
    timeout: 90_000,
  });

  const badge = await tutorPanel
    .locator("span, div")
    .filter({ hasText: /^(Sai|Đúng|Đúng một phần)$/ })
    .first()
    .innerText()
    .catch(() => "");
  console.log("Badge trạng thái:", badge);
  expect(badge, "5x = +20 phải được chấm Đúng").toContain("Đúng");

  const body = await tutorPanel.innerText();
  expect(body, "không được phán oan lỗi toán").not.toMatch(/Loại lỗi: Sai/);
  expect(body, "không được lộ đáp án").not.toContain("x = 4, y = -3");
});

test("3: chỉ nộp đáp án, thiếu lời giải → Đúng một phần + yêu cầu bổ sung", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto(`/join?code=${classCode}`);
  await page.getByLabel("Tên hiển thị").fill(`E2E AnswerOnly ${stamp}`);
  await page.getByRole("button", { name: "Tham gia lớp", exact: true }).click();
  await expect(page).toHaveURL(/\/me$/, { timeout: 20_000 });

  await page.goto(`/work/${assignmentId}`);
  await page
    .getByRole("button", { name: /Bắt đầu làm bài/ })
    .click();
  await page
    .getByRole("textbox", { name: "Bài làm của em" })
    .fill("x = 4, y = -3");
  await page
    .getByRole("region", { name: "Bài làm" })
    .getByRole("button", { name: "Gửi để nhận xét" })
    .click();

  const tutorPanel = page.getByRole("region", { name: "Gia sư AI" });
  await expect(tutorPanel.getByText("Nhận xét", { exact: true })).toBeVisible({
    timeout: 90_000,
  });

  const badge = await tutorPanel
    .locator("span, div")
    .filter({ hasText: /^(Sai|Đúng|Đúng một phần)$/ })
    .first()
    .innerText()
    .catch(() => "");
  console.log("Badge trạng thái:", badge);
  expect(badge, "chỉ đáp án đúng phải là Đúng một phần").toContain(
    "Đúng một phần",
  );

  const body = await tutorPanel.innerText();
  expect(body, "phải báo thiếu lời giải").toContain("chưa hoàn chỉnh");
  expect(body, "không được phán Sai").not.toContain("Sai tính toán");
});
