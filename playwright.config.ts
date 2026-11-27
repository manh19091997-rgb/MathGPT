import { defineConfig, devices } from "@playwright/test";

/**
 * Cấu hình Playwright — kiểm thử toàn luồng (Phần XV – đặc tả).
 *
 * Chạy: npm run test:e2e
 * Yêu cầu: máy chủ phát triển đang chạy (npm run dev) và đã cấu hình
 * .env.local với Supabase thật. Bộ kiểm thử tự tạo và tự dọn dữ liệu.
 */
export default defineConfig({
  testDir: "./tests-e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3002",
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
  },
  // Tự chạy bản sản phẩm (ổn định, không biên dịch lại giữa chừng).
  webServer: {
    command: "npm.cmd run start -- -p 3002",
    url: "http://localhost:3002/api/health",
    reuseExistingServer: true,
    timeout: 60_000,
  },
  projects: [
    {
      name: "desktop-chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "mobile-chromium",
      // Pixel 5: mô phỏng điện thoại trên nền Chromium (đã cài).
      use: { ...devices["Pixel 5"] },
      testMatch: /mobile\.spec\.ts/,
    },
  ],
});
