import { expect, test } from "@playwright/test";

/**
 * Kiểm thử BẮT BUỘC trình soạn thảo toán (yêu cầu Giai đoạn 12):
 * - Phân số đơn giản & lồng nhau (có chủ đích)
 * - Căn thức chứa phân số, số mũ, chỉ số dưới
 * - Hệ phương trình hai ẩn
 * - Văn bản tiếng Việt xen kẽ công thức, nhiều công thức độc lập
 * - Lưu câu hỏi → tải lại → chỉnh sửa (không mất dữ liệu)
 * - Màn hình làm bài của học sinh hiển thị đúng
 */

const stamp = Date.now();

interface MathFieldLike extends HTMLElement {
  insert(content: string, options?: { format?: string }): boolean;
  getValue(format?: string): string;
  focus(options?: { preventScroll?: boolean }): void;
}

/** Chèn latex vào trường MathLive đang mở trong trang. */
async function insertIntoActiveMath(page: import("@playwright/test").Page, latex: string) {
  await page.evaluate((tex) => {
    const fields = Array.from(document.querySelectorAll<MathFieldLike>("math-field"));
    const target = fields[fields.length - 1];
    target.focus();
    target.insert(tex);
  }, latex);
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

test("1. Soạn thảo: phân số, căn thức, số mũ, chỉ số dưới", async ({ page }) => {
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
    const cls = await fetch("/api/teacher/classes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: `Lop Math ${ts}`, grade: 7 }),
    });
    const json = await cls.json();
    return json.class.id as string;
  }, stamp);

  await page.goto("/assignments/new");
  await expect(page.getByRole("heading", { name: "Tạo bài tập mới" })).toBeVisible();

  // --- Phân số đơn giản: bấm nút a/b → tạo khối công thức ---
  await page.getByTitle("Phân số").first().click();
  await page.waitForSelector("math-field", { timeout: 20_000 });

  // --- Căn thức CHỨA phân số (chèn vào cùng công thức) ---
  await page.getByTitle("Căn bậc hai").first().click();
  await insertIntoActiveMath(page, "\\frac{\\sqrt{3}}{2}");

  // --- Số mũ và chỉ số dưới ---
  await page.getByTitle("Số mũ").first().click();
  await insertIntoActiveMath(page, "2");
  await page.getByTitle("Chỉ số dưới").first().click();
  await insertIntoActiveMath(page, "n");

  // Toàn bộ latex được giữ nguyên trong giá trị biểu mẫu.
  const hasAll = await page.evaluate(() => {
    const fields = Array.from(document.querySelectorAll<MathFieldLike>("math-field"));
    const latex = fields.map((f) => f.getValue("latex")).join(" | ");
    return {
      frac: latex.includes("\\frac"),
      sqrt: latex.includes("\\sqrt"),
      power: latex.includes("^"),
      sub: latex.includes("_"),
    };
  });
  expect(hasAll.frac).toBe(true);
  expect(hasAll.sqrt).toBe(true);
  expect(hasAll.power).toBe(true);
  expect(hasAll.sub).toBe(true);
});

test("2. Hệ phương trình + văn bản tiếng Việt xen kẽ + nhiều công thức", async ({ page }) => {
  await loginAsTeacher(page);
  await page.goto("/assignments/new");
  await expect(page.getByRole("heading", { name: "Tạo bài tập mới" })).toBeVisible();

  // Văn bản tiếng Việt.
  const textareas = page.locator("textarea");
  await textareas.first().fill("Cho hệ phương trình sau:");

  // Hệ phương trình hai ẩn.
  await page.getByTitle("Hệ phương trình").first().click();
  await page.waitForSelector("math-field", { timeout: 20_000 });
  await insertIntoActiveMath(page, "x + 4y = 6 \\\\ x + 3y = 5");
  await expect(page.locator("textarea").first()).toHaveValue(/Cho hệ phương trình sau/);

  // Thêm khối văn bản + công thức độc lập khác (căn bậc hai).
  await textareas.first().fill("Cho hệ phương trình sau:\nTìm x và y biết:");
  const addMath = page.getByRole("button", { name: "+ Thêm công thức", exact: true });
  await addMath.click();
  await page.waitForSelector("math-field >> nth=1", { timeout: 20_000 });
  await page.getByTitle("Căn bậc hai").first().click();
  await insertIntoActiveMath(page, "\\sqrt{2}");

  const counts = await page.evaluate(() => ({
    mathFields: document.querySelectorAll("math-field").length,
    text: Boolean(
      Array.from(document.querySelectorAll("textarea")).some(
        (t) => (t as HTMLTextAreaElement).value.includes("Cho hệ phương trình sau"),
      ),
    ),
  }));
  expect(counts.mathFields).toBe(2);
  expect(counts.text).toBe(true);
});

test("3. Chế độ LaTeX đồng bộ hai chiều, hoàn tác hoạt động", async ({ page }) => {
  await loginAsTeacher(page);
  await page.goto("/assignments/new");

  await page.getByTitle("Số mũ").first().click();
  await page.waitForSelector("math-field", { timeout: 20_000 });
  await insertIntoActiveMath(page, "3");

  // Chuyển sang LaTeX → thấy $...$
  await page.getByRole("button", { name: "LaTeX", exact: true }).click();
  const latexBox = page.locator('[data-testid="math-editor-latex"]');
  await expect(latexBox).toHaveValue(/\$/);

  // Sửa trong chế độ LaTeX rồi quay lại trực quan.
  const before = await latexBox.inputValue();
  await latexBox.fill(before + " và $\\pi$");
  await page.getByRole("button", { name: "Trực quan", exact: true }).click();
  await page.waitForSelector("math-field", { timeout: 20_000 });

  const roundTrip = await page.evaluate(() => {
    const fields = Array.from(document.querySelectorAll<MathFieldLike>("math-field"));
    return fields.map((f) => f.getValue("latex")).join("|");
  });
  expect(roundTrip).toContain("\\pi");
  expect(roundTrip).toContain("^"); // công thức cũ không mất

  // Hoàn tác (undo) — quay về trạng thái trước đó (không còn công thức).
  await page.getByTitle("Hoàn tác").click();
  await expect(page.locator("math-field")).toHaveCount(0);
});

test("4. Lưu câu hỏi → mở lại trang sửa → không mất dữ liệu", async ({ page }) => {
  await loginAsTeacher(page);
  await page.goto("/assignments/new");
  await expect(page.getByRole("heading", { name: "Tạo bài tập mới" })).toBeVisible();

  // Chọn lớp + đặt tên.
  await page.getByLabel("Lớp áp dụng").selectOption({ index: 0 });
  await page.getByLabel("Tên bài tập").fill(`Bai math ${stamp}`);
  await page.getByPlaceholder(/Nhập đề bài/).fill("Tính $\\frac{1}{2} + \\frac{1}{3}$ rồi viết kết quả.");

  // Lưu bản nháp → chuyển sang trang chi tiết.
  const saveButton = page.getByRole("button", { name: "Lưu bản nháp" });
  await saveButton.click();
  await expect(page).toHaveURL(/\/assignments\/[0-9a-f-]+$/, { timeout: 20_000 });
  const url = page.url();

  // Mở trang SỬA — nội dung phải được khôi phục.
  await page.goto(url + "/edit");
  await page.waitForSelector("math-field", { timeout: 20_000 });

  const restored = await page.evaluate(() => {
    const fields = Array.from(document.querySelectorAll<MathFieldLike>("math-field"));
    return fields.map((f) => f.getValue("latex")).join("|");
  });
  expect(restored).toContain("\\frac{1}{2}");

  const textBack = await page.getByPlaceholder(/Nhập đề bài/).last().inputValue();
  expect(textBack).toContain("rồi viết kết quả.");
});

test("5. Màn hình học sinh hiển thị CÔNG THỨC (không mã thô)", async ({ page }) => {
  // Học sinh tham gia lớp và mở bài.
  const classCode = await page.evaluate(async (ts) => {
    // Lấy mã lớp từ tài khoản giáo viên cùng phiên.
    const origin = "http://localhost:3002";
    await fetch(`${origin}/api/teacher/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: `mathtest-${ts}@example.com`, password: "MatKhauMath123!" }),
    });
    const res = await fetch(`${origin}/api/teacher/classes`);
    const json = await res.json();
    return json.classes[0].join_code as string;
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

  // Màn hình học sinh có bộ công cụ soạn thảo toán.
  await expect(page.getByText("Gõ công thức")).toBeVisible();
});
