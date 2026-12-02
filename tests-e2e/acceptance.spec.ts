import { existsSync, readFileSync } from "node:fs";

import { expect, test, type Page } from "@playwright/test";

const stamp = Date.now();
const teacherEmail = `e2e-giao-vien-${stamp}@example.com`;
const teacherPassword = "MatKhauE2E123!";
const teacherName = "Giao Vien E2E";
const studentName = `E2E Hoc Sinh ${stamp}`;
const className = `7A E2E ${stamp}`;
const assignmentName = `PT 3x+5=20 E2E ${stamp}`;
const problemText = "Giải phương trình: 3x + 5 = 20";
const answerText = "3x = 20 - 5 = 15 nên x = 5";

let classCode = "";
let assignmentId = "";

test.describe.configure({ mode: "serial" });

function hasOpenAiKey(): boolean {
  for (const file of [".env.local", ".env"]) {
    if (
      existsSync(file) &&
      /^OPENAI_API_KEY=["']?\s*\S/m.test(readFileSync(file, "utf8"))
    ) {
      return true;
    }
  }
  return Boolean(process.env.OPENAI_API_KEY);
}

async function loginAsTeacher(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(teacherEmail);
  await page.getByLabel("Mật khẩu").fill(teacherPassword);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible({
    timeout: 20_000,
  });
}

function assignmentCard(page: Page) {
  return page
    .locator('a[href^="/work/"]')
    .filter({ hasText: assignmentName });
}

test("1: Giáo viên đăng ký, bị chặn tạo bài khi chưa có lớp, tạo lớp và nhận mã", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Chưa có tài khoản?" }).click();
  await page.getByLabel("Tên hiển thị").fill(teacherName);
  await page.getByLabel("Email").fill(teacherEmail);
  await page.getByLabel("Mật khẩu").fill(teacherPassword);
  await page.getByRole("button", { name: "Đăng ký", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible({
    timeout: 20_000,
  });

  await page.goto("/assignments/new");
  await expect(page.getByText("Cần tạo lớp trước")).toBeVisible();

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
  await expect(page.getByRole("heading", { name: "Mã tham gia" })).toBeVisible();
  classCode = (
    await page.locator("p.tracking-\\[0\\.3em\\]").innerText()
  ).trim();
  expect(classCode).toMatch(/^[A-Z2-9]{8}$/);
});

test("2: Giáo viên tạo bài tập và xuất bản", async ({ page }) => {
  await loginAsTeacher(page);
  await page.goto("/assignments/new");

  await page.getByLabel("Tên bài tập").fill(assignmentName);
  await page
    .locator('[aria-label="Nội dung đề bài"]')
    .fill(problemText);
  await page.locator('[aria-label="Đáp án chuẩn"]').fill("x = 5");
  await page
    .locator('[aria-label="Lời giải tham khảo"]')
    .fill("3x = 20 - 5 = 15, chia hai vế cho 3 nên x = 5");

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
  await expect(page.getByText("Đã giao", { exact: true })).toBeVisible();
  assignmentId = new URL(page.url()).pathname.split("/").pop() ?? "";
  expect(assignmentId).not.toBe("");
});

test("3: Học sinh tham gia, thấy bài, lưu tiến độ và nộp bài", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto(`/join?code=${classCode}`);
  await expect(page.getByLabel("Mã lớp")).toHaveValue(classCode);
  await page.getByLabel("Tên hiển thị").fill(studentName);
  await page.getByRole("button", { name: "Tham gia lớp", exact: true }).click();
  await expect(page).toHaveURL(/\/me$/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Bài tập của em" })).toBeVisible();
  await expect(page.getByText(`Xin chào, ${studentName}`)).toBeVisible();

  await expect(assignmentCard(page)).toBeVisible();
  await expect(assignmentCard(page).getByText("Chưa làm", { exact: true })).toBeVisible();

  await assignmentCard(page).click();
  await expect(page).toHaveURL(/\/work\/[0-9a-f-]+$/);
  await expect(
    page.getByRole("heading", { level: 1, name: assignmentName }),
  ).toBeVisible();
  await expect(page.getByText("Giải phương trình")).toBeVisible();

  // Bắt đầu làm bài để hiện ô trả lời (UI yêu cầu bấm trước).
  await page
    .getByRole("button", { name: /Bắt đầu làm bài/ })
    .click({ timeout: 10_000 });

  await page
    .getByRole("textbox", { name: "Bài làm của em" })
    .fill(answerText);

  await page
    .getByRole("region", { name: "Bài làm" })
    .getByRole("button", { name: "Gửi để nhận xét" })
    .click();
  await expect(
    page
      .getByRole("region", { name: "Gia sư AI" })
      .getByText("Nhận xét", { exact: true }),
  ).toBeVisible({ timeout: 60_000 });

  await page.getByRole("button", { name: "Lưu tiến độ", exact: true }).click();
  await expect(page.getByText("Đã lưu tiến độ!", { exact: true })).toBeVisible({
    timeout: 15_000,
  });

  await page.goto("/me");
  await expect(
    assignmentCard(page).getByText("Đang làm", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/\/10/)).toHaveCount(0);

  await assignmentCard(page).click();
  await expect(
    page.getByRole("textbox", { name: "Bài làm của em" }),
  ).toContainText(answerText);

  await page.getByRole("button", { name: "Nộp bài", exact: true }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Nộp bài", exact: true })
    .click();
  await expect(page.getByText("Em đã nộp bài thành công!")).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText("Em đã nộp bài lúc")).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Bài làm của em" }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Lưu tiến độ" })).toHaveCount(0);

  await page.goto("/me");
  await expect(
    assignmentCard(page).getByText("Đã nộp", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/\/10/)).toHaveCount(0);
});

test("4: Giáo viên xem báo cáo, điểm AI", async ({ page }) => {
  test.setTimeout(120_000);
  await loginAsTeacher(page);
  await page.goto(`/assignments/${assignmentId}/report`);

  await expect(page.getByRole("heading", { name: "Báo cáo:" })).toBeVisible();
  const row = page.locator("tr", { hasText: studentName });
  await expect(row).toBeVisible();
  await expect(row).toContainText("Đã nộp");

  if (hasOpenAiKey()) {
    await expect(row).toContainText(/\d+\/10/, { timeout: 90_000 });
  } else {
    console.log("Bỏ qua assert điểm AI: thiếu OPENAI_API_KEY");
  }
});
