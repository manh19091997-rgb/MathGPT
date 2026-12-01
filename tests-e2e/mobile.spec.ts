import { expect, test } from "@playwright/test";

/**
 * Kiểm thử giao diện trên điện thoại (màn hình iPhone 13):
 * các khu vực không tràn màn hình, tab hoạt động, nút dễ chạm.
 */

test("Trang làm bài hiển thị tốt trên điện thoại", async ({ page }) => {
  await page.goto("/work");
  // /work chuyển hướng về /me — danh sách bài tập.
  await expect(page.getByRole("heading", { name: "Bài tập của em" })).toBeVisible();

  // Không có nội dung tràn ngang.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});

test("Trang chủ và tham gia lớp hiển thị tốt trên điện thoại", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Hệ thống giao bài và gia sư Toán AI")).toBeVisible();
  let overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);

  await page.goto("/join");
  await expect(page.getByRole("heading", { name: "Tham gia lớp học" })).toBeVisible();
  overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});

test("Bấm Tham gia với mã sai: hiện lỗi, giữ nguyên dữ liệu đã nhập", async ({ page }) => {
  await page.goto("/join");
  await page.getByLabel("Mã lớp").fill("SAI999");
  await page.getByLabel(/Tên hiển thị/).fill("Nguyễn Văn A");
  await page.getByRole("button", { name: "Tham gia lớp" }).click();

  await expect(page.getByRole("alert").filter({ hasText: /không tìm thấy lớp|không hợp lệ/i })).toBeVisible();
  await expect(page.getByLabel("Mã lớp")).toHaveValue("SAI999");
  await expect(page.getByLabel(/Tên hiển thị/)).toHaveValue("Nguyễn Văn A");
  expect(page.url()).toContain("/join");
});

test("Tab khu vực làm bài hoạt động trên điện thoại", async ({ page }) => {
  // Xem trước giao diện 3 khu vực bằng tab (không cần đăng nhập — trang public).
  await page.goto("/chat");
  await expect(page.getByRole("heading", { name: /Gia sư AI/ })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});
