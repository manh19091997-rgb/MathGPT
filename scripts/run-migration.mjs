import { readFileSync } from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/run-migration.mjs <file.sql>");
  process.exit(1);
}

let sql;
try {
  sql = readFileSync(file, "utf8");
} catch {
  console.error(`Không đọc được file SQL: ${file} (chạy từ thư mục gốc repo?)`);
  process.exit(1);
}

let envText;
try {
  envText = readFileSync(".env", "utf8");
} catch {
  console.error("Không đọc được .env — hãy chạy từ thư mục gốc repo.");
  process.exit(1);
}
const env = Object.fromEntries(
  envText
    .split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    }),
);

const url = env.SUPABASE_URL;
const token = env.SUPABASE_TOKEN;
if (!url || !token) {
  console.error("Thiếu SUPABASE_URL hoặc SUPABASE_TOKEN trong .env");
  process.exit(1);
}
const ref = new URL(url).hostname.split(".")[0];

const res = await fetch(
  `https://api.supabase.com/v1/projects/${ref}/database/query`,
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query: sql }),
  },
);

const body = await res.json().catch(() => null);
if (!res.ok) {
  console.error(`Migration THẤT BẠI (HTTP ${res.status}):`);
  console.error(JSON.stringify(body, null, 2));
  process.exit(1);
}
console.log(`OK — đã chạy ${file}`);
console.log(JSON.stringify(body, null, 2));
