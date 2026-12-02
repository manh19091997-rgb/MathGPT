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
  return data;
}

async function timed(jar, path, body) {
  const start = performance.now();
  const data = await call(jar, path, body);
  return { ms: Math.round(performance.now() - start), data };
}

function stats(samples) {
  const values = samples.map((s) => s.ms);
  const avg = Math.round(values.reduce((a, b) => a + b, 0) / values.length);
  return { runs: values, avg };
}

const stamp = Date.now();
const problem = "Giải phương trình: 3x + 5 = 20";
const answer = "3x = 20 - 5 = 15 nên x = 5";

const teacher = cookieJar();
await call(teacher, "/api/teacher/signup", {
  email: `bench-${stamp}@example.com`,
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

const solutionFields = solutions[0].data.solution;
console.log(
  JSON.stringify(
    {
      solution: stats(solutions),
      analyze: stats(analyzes),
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
