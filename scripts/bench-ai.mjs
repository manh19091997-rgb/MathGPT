import { readFileSync } from "node:fs";

const BASE = process.env.BENCH_BASE ?? "http://localhost:3000";
const RUNS = Number(process.env.BENCH_RUNS ?? 3);

function cookieJar() {
  const jar = new Map();
  return {
    header() {
      return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
    },
    absorb(response) {
      for (const raw of response.headers.getSetCookie?.() ?? []) {
        const pair = raw.split(";")[0];
        const idx = pair.indexOf("=");
        jar.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
      }
    },
  };
}

async function call(jar, path, body) {
  const response = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: jar.header(),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  jar.absorb(response);
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(`${path} -> ${response.status} ${JSON.stringify(data)}`);
  }
  lastTiming = response.headers.get("server-timing") ?? "";
  return data;
}

let lastTiming = "";

function parseTiming(header) {
  return Object.fromEntries(
    header
      .split(",")
      .map((part) => /^\s*([\w-]+);dur=(\d+)/.exec(part))
      .filter(Boolean)
      .map((m) => [m[1], Number(m[2])]),
  );
}

async function timed(jar, path, body) {
  const start = performance.now();
  const data = await call(jar, path, body);
  return {
    ms: Math.round(performance.now() - start),
    data,
    stages: parseTiming(lastTiming),
  };
}

function stats(samples) {
  const values = samples.map((s) => s.ms);
  const avg = Math.round(values.reduce((a, b) => a + b, 0) / values.length);
  const sorted = [...values].sort((a, b) => a - b);
  const pick = (q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
  const stageNames = [...new Set(samples.flatMap((s) => Object.keys(s.stages ?? {})))];
  const stages = Object.fromEntries(
    stageNames.map((name) => [
      name,
      Math.round(
        samples.reduce((sum, s) => sum + (s.stages?.[name] ?? 0), 0) / samples.length,
      ),
    ]),
  );
  return { runs: values, avg, p50: pick(0.5), p95: pick(0.95), stages };
}

function loadEnv() {
  let text;
  try {
    text = readFileSync(".env", "utf8");
  } catch {
    return null;
  }
  return Object.fromEntries(
    text
      .split(/\r?\n/)
      .filter((l) => l.includes("=") && !l.startsWith("#"))
      .map((l) => {
        const i = l.indexOf("=");
        return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
      }),
  );
}

async function runSql(sql) {
  const env = loadEnv();
  if (!env?.SUPABASE_URL || !env?.SUPABASE_TOKEN) {
    throw new Error("Thiếu SUPABASE_URL hoặc SUPABASE_TOKEN trong .env");
  }
  const ref = new URL(env.SUPABASE_URL).hostname.split(".")[0];
  const res = await fetch(
    `https://api.supabase.com/v1/projects/${ref}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.SUPABASE_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: sql }),
    },
  );
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${JSON.stringify(body)}`);
  }
  return body;
}

const stamp = Date.now();
const problem = "Giải phương trình: 3x + 5 = 20";
const answer = "3x = 20 - 5 = 15 nên x = 5";
const email = `bench-${stamp}@example.com`;

const teacher = cookieJar();
await call(teacher, "/api/teacher/signup", {
  email,
  password: "MatKhauBench123!",
  displayName: "Bench Teacher",
});
const { class: klass } = await call(teacher, "/api/teacher/classes", {
  name: `Lop Bench ${stamp}`,
  grade: 7,
});
const { assignment } = await call(teacher, "/api/teacher/assignments", {
  classId: klass.id,
  name: `Bai Bench ${stamp}`,
  maxScore: 10,
  status: "published",
  aiEnabled: true,
  hintsEnabled: true,
  maxHintLevel: 3,
  showSolutionAfterSubmit: false,
  maxAttempts: 1,
  allowEditAfterFeedback: true,
  problem: {
    content: problem,
    type: "tu_luan",
    expectedAnswer: "x = 5",
    referenceSolution: "3x = 15, chia hai vế cho 3 nên x = 5",
  },
});

const student = cookieJar();
await call(student, "/api/student/join", {
  classCode: klass.join_code,
  displayName: `HS Bench ${stamp}`,
});

const solutions = [];
for (let i = 0; i < RUNS; i++) {
  solutions.push(
    await timed(teacher, "/api/teacher/ai/solution", {
      content: problem,
      grade: 7,
    }),
  );
}

const analyzes = [];
for (let i = 0; i < RUNS; i++) {
  analyzes.push(
    await timed(student, `/api/student/tutor/${assignment.id}/analyze`, {
      answer,
    }),
  );
}

const chats = [];
const history = [];
for (const message of [
  "Em chuyển vế 5 sang phải có đúng không ạ?",
  "Bước tiếp theo em nên làm gì?",
  "Vì sao phải chia hai vế cho 3?",
].slice(0, Math.max(1, RUNS))) {
  const result = await timed(student, `/api/student/tutor/${assignment.id}/chat`, {
    message,
    history: history.slice(-12),
  });
  history.push({ role: "student", content: message }, { role: "tutor", content: result.data.answer });
  chats.push(result);
}

const solutionFields = solutions[0].data.solution;
console.log(
  JSON.stringify(
    {
      solution: stats(solutions),
      analyze: stats(analyzes),
      chat: stats(chats),
      chatAnswers: chats.map((c) => c.data.answer),
      solutionFields: Object.fromEntries(
        Object.entries(solutionFields).map(([k, v]) => [
          k,
          typeof v === "string" ? v.length : typeof v,
        ]),
      ),
      aiUsed: analyzes.map((a) => a.data.aiUsed),
    },
    null,
    2,
  ),
);

await new Promise((resolve) => setTimeout(resolve, 1500));
const snapshots = await runSql(
  `SELECT kind, count(*) FILTER (WHERE answer_snapshot <> '') AS with_answer, count(*) AS total FROM tutor_feedback WHERE submission_id IN (SELECT id FROM submissions WHERE assignment_id = '${assignment.id}') GROUP BY kind;`,
);
console.log("answer_snapshot:", JSON.stringify(snapshots));

const cleanupSql = `
DELETE FROM tutor_feedback WHERE submission_id IN (SELECT id FROM submissions WHERE assignment_id = '${assignment.id}');
DELETE FROM submissions WHERE assignment_id = '${assignment.id}';
DELETE FROM assignments WHERE id = '${assignment.id}';
DELETE FROM student_sessions WHERE member_id IN (SELECT id FROM class_members WHERE class_id = '${klass.id}');
DELETE FROM class_members WHERE class_id = '${klass.id}';
DELETE FROM classes WHERE id = '${klass.id}';
DELETE FROM teacher_profiles WHERE id IN (SELECT id FROM auth.users WHERE email = '${email}');
DELETE FROM auth.users WHERE email = '${email}';
`;

try {
  await runSql(cleanupSql);
  console.log("cleanup: OK");
} catch (error) {
  console.error(`cleanup THẤT BẠI — rác còn trong DB: ${error.message}`);
  process.exitCode = 1;
}
