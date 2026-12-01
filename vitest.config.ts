import path from "node:path";
import { defineConfig } from "vitest/config";

/**
 * Cấu hình Vitest — kiểm thử đơn vị (tests/).
 * Kiểm thử toàn luồng Playwright nằm riêng ở tests-e2e/.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "server-only": path.resolve(__dirname, "tests/helpers/server-only.ts"),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    exclude: ["tests-e2e/**", "node_modules/**"],
  },
});
