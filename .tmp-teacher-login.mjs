import { chromium } from "@playwright/test";

const base = "http://localhost:3000";
const stamp = Date.now();
const email = `gv-thu-${stamp}@example.com`;
const password = "MatKhauThu123!";
const displayName = "Thầy Trần Văn Thử";

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const log = [];

page.on("console", (m) => {
  if (m.type() === "error") log.push(`console.error: ${m.text()}`);
});
page.on("pageerror", (e) => log.push(`pageerror: ${e.message}`));

try {
  // 1. Đăng ký tài khoản giáo viên mới qua giao diện.
  await page.goto(`${base}/login`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Chưa có tài khoản/ }).click();
  await page.getByLabel("Tên hiển thị").fill(displayName);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill(password);
  await page.getByRole("button", { name: "Đăng ký", exact: true }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 30000 });
  await page.getByRole("heading", { name: "Tổng quan" }).waitFor({ timeout: 30000 });
  await page.screenshot({ path: "test-results/teacher-dashboard.png", fullPage: true });
  log.push("SIGNUP+LOGIN OK -> " + page.url());

  // 2. Đăng xuất rồi đăng nhập lại bằng form đăng nhập.
  await context.clearCookies();
  await page.goto(`${base}/login`, { waitUntil: "domcontentloaded" });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill(password);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 30000 });
  await page.getByRole("heading", { name: "Tổng quan" }).waitFor({ timeout: 30000 });
  log.push("RE-LOGIN OK -> " + page.url());

  const heading = await page.getByRole("heading", { name: "Tổng quan" }).innerText();
  const bodyText = (await page.locator("body").innerText()).slice(0, 400);
  log.push("HEADING: " + heading);
  log.push("BODY: " + bodyText.replace(/\n+/g, " | "));

  // 3. Mở trang lớp học để chắc chắn phiên hoạt động.
  await page.goto(`${base}/classes`, { waitUntil: "domcontentloaded" });
  log.push("CLASSES URL: " + page.url());
  log.push("CLASSES H1: " + (await page.locator("h1").first().innerText()));
} catch (err) {
  log.push("FAILED: " + err.message);
  try {
    await page.screenshot({ path: "test-results/teacher-login-failure.png", fullPage: true });
  } catch {}
} finally {
  console.log(JSON.stringify({ email, password, log }, null, 2));
  await browser.close();
}
