import { expect, test } from "@playwright/test";

/**
 * Kiểm thử BẮT BUỘC trình soạn thảo toán WYSIWYG (Lexical + MathLive):
 * - Chèn công thức bằng nút ∑ → chip KaTeX render trong ô nhập
 * - Bấm chip → sửa inline tại chỗ bằng math-field + bàn phím ảo
 * - Dán text chứa $...$ → tự tách thành chip công thức
 * - Hoàn tác (undo)
 * - Lưu câu hỏi → tải lại trang sửa → không mất dữ liệu
 * - Màn hình làm bài của học sinh hiển thị công thức (không mã thô)
 */

const stamp = Date.now();

interface MathFieldLike extends HTMLElement {
  insert(content: string, options?: { format?: string }): boolean;
  getValue(format?: string): string;
  setValue(latex: string): void;
  focus(options?: { preventScroll?: boolean }): void;
}

/** Ô nhập đề bài WYSIWYG (contenteditable có aria-label). */
function problemEditor(page: import("@playwright/test").Page) {
  return page.locator('[aria-label="Nội dung đề bài"]');
}

/** Chèn latex vào math-field inline đang sửa trong editor (atomic, chống race). */
async function setMathValue(
  page: import("@playwright/test").Page,
  latex: string,
) {
  await page.waitForFunction(
    (tex) => {
      const fields = document.querySelectorAll("math-field");
      if (!fields.length) return false;
      const target = fields[fields.length - 1] as MathFieldLike;
      target.focus();
      target.setValue(tex);
      if (target.getValue().length === 0) return false;
      target.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    },
    latex,
    { timeout: 20_000 },
  );
}

/** Bấm nút ∑ Công thức → math-field inline hiện trong editor (không popover). */
async function clickInsertFormula(page: import("@playwright/test").Page) {
  const button = page
    .getByRole("button", { name: "∑ Công thức" })
    .first();
  await button.evaluate((el) => (el as HTMLButtonElement).click());
  await page.waitForFunction(
    () => {
      const ed = document.querySelector('[aria-label="Nội dung đề bài"]');
      return Boolean(ed && ed.querySelector("math-field"));
    },
    undefined,
    { timeout: 15_000 },
  );
  // Đợi React effects sync editingKey trước khi gõ latex.
  await page.waitForTimeout(200);
}

/** Đóng phiên sửa: bấm nút ✕ trên bàn phím ảo (commit latex + ẩn keyboard). */
async function closeComposer(page: import("@playwright/test").Page) {
  const closeKey = page
    .locator(".ML__keyboard")
    .getByText("✕", { exact: true })
    .first();
  await closeKey.click({ timeout: 10_000 });
  await page.waitForFunction(
    () => {
      const ed = document.querySelector('[aria-label="Nội dung đề bài"]');
      return Boolean(ed && !ed.querySelector("math-field"));
    },
    undefined,
    { timeout: 15_000 },
  );
  await page.waitForTimeout(150);
}

/** Đăng nhập giáo viên trong phiên trình duyệt hiện tại. */
async function loginAsTeacher(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.evaluate(async (ts) => {
    await fetch("/api/teacher/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: `mathtest-${ts}@example.com`,
        password: "MatKhauMath123!",
      }),
    });
  }, stamp);
}

test.describe.configure({ mode: "serial" });

test("1. Soạn thảo: gõ chữ + chèn công thức ∑ → chip KaTeX trong ô nhập", async ({
  page,
}) => {
  // Đăng ký giáo viên + tạo lớp (qua API trong trang — cookie dùng chung).
  await page.goto("/login");
  await page.evaluate(async (ts) => {
    await fetch("/api/teacher/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: `mathtest-${ts}@example.com`,
        password: "MatKhauMath123!",
        displayName: "Math Test",
      }),
    });
    await fetch("/api/teacher/classes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: `Lop Math ${ts}`, grade: 7 }),
    });
  }, stamp);

  await page.goto("/assignments/new");
  await expect(
    page.getByRole("heading", { name: "Tạo bài tập mới" }),
  ).toBeVisible();

  const editor = problemEditor(page);
  await editor.click();
  await editor.fill("Tính ");

  // Chèn công thức bằng nút ∑ → math-field inline hiện trong editor.
  await clickInsertFormula(page);
  await setMathValue(page, "\\frac{1}{2} + \\frac{1}{3}");
  await closeComposer(page);

  // Chip KaTeX render ngay trong ô nhập.
  await expect(editor.locator(".katex").first()).toBeVisible({
    timeout: 15_000,
  });
  const html = await editor.innerHTML();
  expect(html).toContain("frac");

  // Preview cột phải cũng render công thức (không mã LaTeX thô).
  const preview = page
    .locator("section")
    .filter({ hasText: "ĐỀ BÀI" })
    .first();
  await expect(preview.locator(".katex").first()).toBeVisible();
});

test("2. Sửa công thức: bấm chip → math-field inline hiện đúng latex → đổi được", async ({
  page,
}) => {
  await loginAsTeacher(page);
  await page.goto("/assignments/new");

  const editor = problemEditor(page);
  await editor.click();
  await editor.fill("Giải hệ: ");
  await clickInsertFormula(page);
  await setMathValue(page, "x + 4y = 6");
  await closeComposer(page);
  await expect(editor.locator(".katex").first()).toBeVisible({
    timeout: 15_000,
  });

  // Bấm vào chip công thức trong bài.
  await editor.locator(".katex").first().click({ force: true });
  await page.waitForFunction(
    () => document.querySelectorAll("math-field").length > 0,
    undefined,
    { timeout: 10_000 },
  );

  // Inline hiện đúng latex đang sửa.
  const value = await page.evaluate(() => {
    const fields = Array.from(
      document.querySelectorAll<MathFieldLike>("math-field"),
    );
    return fields.map((f) => f.getValue());
  });
  expect(value.join("|")).toContain("x + 4y = 6");

  // Đổi giá trị trực tiếp trên biểu thức.
  await setMathValue(page, "x + 4y = 10");
  await closeComposer(page);

  const html = await editor.innerHTML();
  expect(html).toContain("10");
});

test("3. Dán text chứa $...$ → tự tách thành chip công thức", async ({
  page,
}) => {
  await loginAsTeacher(page);
  await page.goto("/assignments/new");

  const editor = problemEditor(page);
  await editor.click();
  await editor.evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData("text/plain", "Tính $\\sqrt{9} = 3$ nhé");
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData: dt,
        bubbles: true,
        cancelable: true,
      }),
    );
  });

  await expect(editor.locator(".katex").first()).toBeVisible();
  const text = await editor.innerText();
  expect(text).toContain("Tính");
  expect(text).toContain("nhé");
  // Không còn mã LaTeX thô dạng $...$ trong ô nhập.
  expect(text).not.toContain("$\\sqrt");
});

test("4. Hoàn tác (undo) gỡ công thức đã chèn", async ({ page }) => {
  await loginAsTeacher(page);
  await page.goto("/assignments/new");

  const editor = problemEditor(page);
  await editor.click();
  await editor.fill("Xóa nhanh: ");
  await clickInsertFormula(page);
  await setMathValue(page, "2^2 = 4");
  await closeComposer(page);
  await expect(editor.locator(".katex").first()).toBeVisible({
    timeout: 15_000,
  });

  await editor.evaluate((el) => (el as HTMLElement).focus());
  // Undo có thể cần 2 bước: gỡ latex trước, rồi gỡ chip.
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(300);
    const count = await editor.locator(".katex").count();
    if (count === 0) break;
  }
  await expect(editor.locator(".katex")).toHaveCount(0, { timeout: 5_000 });
});

test("5. Lưu câu hỏi → mở lại trang sửa → không mất dữ liệu", async ({
  page,
}) => {
  await loginAsTeacher(page);
  await page.goto("/assignments/new");
  await expect(
    page.getByRole("heading", { name: "Tạo bài tập mới" }),
  ).toBeVisible();

  // Chọn lớp + đặt tên.
  await page.getByLabel("Lớp áp dụng").selectOption({ index: 0 });
  await page.getByLabel("Tên bài tập").fill(`Bai math ${stamp}`);
  const editor = problemEditor(page);
  await editor.click();
  await editor.fill("Tính ");
  await clickInsertFormula(page);
  await setMathValue(page, "\\frac{1}{2} + \\frac{1}{3}");
  await closeComposer(page);
  await editor.pressSequentially(" rồi viết kết quả.", { delay: 30 });

  // Xuất bản (học sinh chỉ thấy bài đã xuất bản) → trang chi tiết.
  await page.getByRole("button", { name: "Duyệt và xuất bản" }).click();
  await expect(page).toHaveURL(/\/assignments\/[0-9a-f-]+$/, {
    timeout: 20_000,
  });
  const url = page.url();

  // Mở trang SỬA — nội dung phải được khôi phục (chip KaTeX + chữ).
  await page.goto(url + "/edit");
  await expect(problemEditor(page)).toBeVisible({ timeout: 20_000 });
  const restored = problemEditor(page);
  await expect(restored.locator(".katex").first()).toBeVisible({
    timeout: 20_000,
  });
  const text = await restored.innerText();
  expect(text).toContain("rồi viết kết quả.");
});

test("6. Màn hình học sinh hiển thị CÔNG THỨC (không mã thô)", async ({
  page,
}) => {
  // Về trang app trước để fetch same-origin (page mới đang ở about:blank).
  await page.goto("/");
  // Học sinh tham gia lớp và mở bài.
  const classCode = await page.evaluate(async (ts) => {
    const origin = "http://localhost:3002";
    await fetch(`${origin}/api/teacher/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: `mathtest-${ts}@example.com`,
        password: "MatKhauMath123!",
      }),
    });
    const res = await fetch(`${origin}/api/teacher/classes`);
    const json = await res.json();
    const mine = (json.classes as Array<{ name: string; join_code: string }>)
      .find((c) => c.name === `Lop Math ${ts}`);
    return mine?.join_code ?? "";
  }, stamp);

  await page.goto(`/join?code=${classCode}`);
  await page.getByLabel("Tên hiển thị").fill(`HS Math ${stamp}`);
  await page.getByRole("button", { name: "Tham gia lớp" }).click();

  await page.getByText(`Bai math ${stamp}`).first().click();
  await expect(page.getByText("Tính", { exact: false })).toBeVisible();

  // Công thức hiển thị (KaTeX), KHÔNG còn mã LaTeX thô.
  await page.waitForSelector(".katex", { timeout: 20_000 });
  const katexCount = await page.locator(".katex").count();
  expect(katexCount).toBeGreaterThan(0);
  const bodyText = await page.locator("body").innerText();
  expect(bodyText).not.toContain("\\frac{1}{2}");

  // Học sinh thấy bài tập và có nút bắt đầu làm bài.
  await expect(
    page.getByRole("button", { name: /Bắt đầu làm bài/ }),
  ).toBeVisible();
});
