import {
  devices,
  expect,
  test,
  type Browser,
  type Page,
} from "@playwright/test";

const stamp = Date.now();
const names = {
  first: `UX cu nhat ${stamp}`,
  second: `UX moi nhat ${stamp}`,
  closed: `UX da dong ${stamp}`,
};
const ids: Record<keyof typeof names, string> = {
  first: "",
  second: "",
  closed: "",
};
let classCode = "";
let classId = "";
let teacherState: Awaited<
  ReturnType<Awaited<ReturnType<Browser["newContext"]>>["storageState"]>
>;

const feedback = {
  stepStatus: "INCORRECT",
  errorKind: null,
  comment: "NHAN-XET-GIA-LAP",
  errorLocation: "dòng 1",
  explanation: "GIAI-THICH-DAI",
  guidingQuestion: "CAU-HOI-DAN-DAT",
  nextHint: "BUOC-TIEP-THEO",
  verificationStatus: "unverified",
  errorLine: null,
};

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL });
  const api = context.request;
  const signup = await api.post("/api/teacher/signup", {
    data: {
      email: `e2e-ux-${stamp}@example.com`,
      password: "MatKhauE2E123!",
      displayName: "Giao Vien UX",
    },
  });
  expect(signup.ok(), await signup.text()).toBe(true);
  const klass = await api.post("/api/teacher/classes", {
    data: { name: `9A UX ${stamp}`, grade: 9 },
  });
  expect(klass.status(), await klass.text()).toBe(201);
  classId = (await klass.json()).class.id;
  const classes = (await (await api.get("/api/teacher/classes")).json()).classes;
  const created = classes.find((item: { id: string }) => item.id === classId);
  classCode = created.join_code ?? created.joinCode;

  const topics = (await (await api.get("/api/teacher/topics?grade=9")).json()).topics;
  const topic = topics[0].name;

  for (const key of ["first", "second", "closed"] as const) {
    const response = await api.post("/api/teacher/assignments", {
      data: {
        classId,
        name: names[key],
        topic,
        maxScore: 10,
        status: "published",
        aiEnabled: true,
        hintsEnabled: true,
        maxHintLevel: 2,
        showSolutionAfterSubmit: false,
        maxAttempts: 1,
        allowEditAfterFeedback: true,
        problem: {
          content: "Giải hệ phương trình: 2x - y = 5 và 3x + 2y = 11",
          type: "tu_luan",
          expectedAnswer: "x = 3, y = 1",
          hints: { 1: "GOI-Y-MOT", 2: "GOI-Y-HAI" },
        },
      },
    });
    expect(response.status(), await response.text()).toBe(201);
    ids[key] = (await response.json()).assignment.id;
  }
  teacherState = await context.storageState();
  await context.close();
});

test.afterAll(async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, storageState: teacherState });
  await context.request.patch(`/api/teacher/classes/${classId}`, {
    data: { status: "closed" },
  });
  await context.close();
});

async function join(page: Page, name: string) {
  const response = await page.request.post("/api/student/join", {
    data: { classCode, displayName: name },
  });
  expect(response.ok(), await response.text()).toBe(true);
}

async function openWork(page: Page, id: string) {
  await page.goto(`/work/${id}`);
  const start = page.getByRole("button", { name: /Bắt đầu làm bài/ });
  await expect(start.or(editor(page)).first()).toBeVisible({ timeout: 30_000 });
  if (await start.isVisible()) await start.click();
  await expect(editor(page)).toBeVisible();
}

const editor = (page: Page) =>
  page.getByRole("textbox", { name: "Bài làm của em" });
const timeline = (page: Page) => page.getByRole("log");
const hintButton = (page: Page, level: number) =>
  page.getByRole("button", { name: new RegExp(`^Cấp ${level}`) });

async function type(page: Page, text: string) {
  await editor(page).click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type(text);
}

async function expectNoOverflow(page: Page) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

for (const [label, options] of [
  ["desktop", { viewport: { width: 1280, height: 720 } }],
  ["mobile", devices["Pixel 5"]],
] as const) {
  test(`${label}: gợi ý, nhận xét, chat và tự lưu`, async ({ browser, baseURL }) => {
    const mobile = label === "mobile";
    const context = await browser.newContext({ ...options, baseURL });
    const page = await context.newPage();
    await join(page, `HS ${label} ${stamp}`);
    await openWork(page, ids.first);
    const openTutor = async () => {
      if (mobile) await page.getByRole("button", { name: /^Gia sư AI/ }).click();
    };
    const closeTutor = async () => {
      if (mobile) await page.getByRole("button", { name: "Đóng gia sư" }).click();
    };

    await page.getByRole("button", { name: "Gửi để nhận xét" }).click();
    const emptyError = page.getByText("Em cần nhập nội dung trước khi gửi nhé.");
    await expect(emptyError).toBeVisible();

    const calls: string[] = [];
    await page.route("**/save", async (route) => {
      calls.push("save:start");
      await new Promise((resolve) => setTimeout(resolve, 800));
      const response = await route.fetch();
      calls.push(`save:${response.status()}`);
      await route.fulfill({ response });
    });
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/analyze", async (route) => {
      calls.push("analyze");
      await gate;
      await route.fulfill({ json: { feedback, aiUsed: true } });
    });

    await type(page, "y = 2x - 5");
    await expect(emptyError).toHaveCount(0);
    await page.waitForTimeout(1_900);
    await page.getByRole("button", { name: "Gửi để nhận xét" }).click();
    await expect.poll(() => calls.includes("analyze")).toBe(true);
    expect(calls.filter((call) => call !== "save:start" && call !== "save:200")).toEqual(["analyze"]);
    expect(calls.lastIndexOf("save:200")).toBeLessThan(calls.indexOf("analyze"));
    expect(calls).toContain("save:200");

    await closeTutor();
    release();
    if (mobile) {
      await expect(page.getByRole("button", { name: /Gia sư AI\s*Mới/ })).toBeVisible();
      await expectNoOverflow(page);
      await page.screenshot({ path: test.info().outputPath("unread.png") });
    }
    await openTutor();
    await expect(timeline(page).getByText("NHAN-XET-GIA-LAP")).toBeInViewport();
    await expect(timeline(page).getByText("BUOC-TIEP-THEO")).toBeInViewport();
    await expect(timeline(page).getByText("GIAI-THICH-DAI")).toBeHidden();
    await timeline(page).getByText("Xem giải thích").click();
    await expect(timeline(page).getByText("GIAI-THICH-DAI")).toBeVisible();

    await hintButton(page, 1).click();
    await expect(timeline(page).getByText("GOI-Y-MOT")).toBeInViewport();
    await hintButton(page, 2).click();
    await expect(timeline(page).getByText("GOI-Y-HAI")).toBeInViewport();
    await hintButton(page, 1).click();
    await expect(timeline(page).getByText("GOI-Y-MOT")).toHaveCount(1);
    await expect(timeline(page).getByText("GOI-Y-MOT")).toBeInViewport();
    await expect(hintButton(page, 3)).toBeDisabled();

    await page.route("**/chat", (route) =>
      route.fulfill({ json: { answer: "TRA-LOI-GIA-LAP" } }),
    );
    await page.getByLabel("Câu hỏi cho thầy/cô AI").fill("Vì sao em sai?");
    await page.getByRole("button", { name: "Gửi", exact: true }).click();
    await expect(timeline(page).getByText("TRA-LOI-GIA-LAP")).toBeInViewport();
    await page.screenshot({ path: test.info().outputPath("tutor.png") });
    await closeTutor();

    await page.unroute("**/save");
    await page.route("**/save", (route) => route.abort());
    await type(page, " + 0");
    await expect(page.getByText("Chưa lưu được, đang tự thử lại…")).toBeVisible();
    await page.unroute("**/save");
    await expect(page.getByText(/Đã lưu lúc/)).toBeVisible({ timeout: 15_000 });

    await openWork(page, ids.first);
    await expect(editor(page)).toContainText("+ 0");
    await openTutor();
    await expect(timeline(page).getByText("GOI-Y-MOT")).toBeVisible();
    await expect(timeline(page).getByText("GOI-Y-HAI")).toHaveCount(1);
    await context.close();
  });
}

test("lỗi mạng khi lưu và nộp bài", async ({ page }) => {
  test.setTimeout(120_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await join(page, `HS loi mang ${stamp}`);
  await openWork(page, ids.first);
  const alert = page.locator('p[role="alert"]');

  await page.route("**/save", (route) => route.abort());
  await type(page, "y = 2x - 5");
  await page.getByRole("button", { name: "Lưu tiến độ" }).click();
  await expect(alert).toHaveText("Không lưu được, em thử lại nhé.");
  await page.unroute("**/save");
  await expect(page.getByText(/Đã lưu lúc/)).toBeVisible({ timeout: 15_000 });
  await expect(alert).toHaveCount(0);

  await page.route("**/submit", (route) => route.abort());
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Nộp bài" }).click();
  await expect(alert).toHaveText("Không nộp được bài, em thử lại nhé.");
  await expect(page.getByRole("button", { name: "Nộp bài" })).toBeEnabled();

  await page.route("**/save", () => {});
  await type(page, " + 0");
  await expect(alert).toHaveCount(0);
  await hintButton(page, 1).click();
  await expect(timeline(page).getByText("GOI-Y-MOT")).toBeVisible({
    timeout: 25_000,
  });
  await page.unroute("**/save");
  await expect(page.getByText(/Đã lưu lúc/)).toBeVisible({ timeout: 30_000 });
  expect(pageErrors).toEqual([]);
});

test("gợi ý xin trước khi gõ vẫn còn sau khi tải lại", async ({ page }) => {
  await join(page, `HS moi ${stamp}`);
  await openWork(page, ids.first);
  await hintButton(page, 1).click();
  await expect(timeline(page).getByText("GOI-Y-MOT")).toBeVisible();
  await page.waitForTimeout(1_500);
  await page.reload();
  await expect(timeline(page).getByText("GOI-Y-MOT")).toBeVisible();
});

test("danh sách ưu tiên bài đang làm, bài đóng chỉ đọc", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ ...devices["Pixel 5"], baseURL });
  const page = await context.newPage();
  await join(page, `HS danh sach ${stamp}`);
  const cards = page
    .getByRole("region", { name: "Cần làm" })
    .locator('a[href^="/work/"]');
  await page.goto("/me");
  await expect(cards).toHaveCount(3);
  await expect(cards.first()).toContainText(names.closed);

  for (const id of [ids.first, ids.closed]) {
    const saved = await page.request.post(`/api/student/submissions/${id}/save`, {
      data: { answer: "y = 2x - 5" },
    });
    expect(saved.ok()).toBe(true);
  }
  const teacher = await browser.newContext({ baseURL, storageState: teacherState });
  const closing = await teacher.request.patch(
    `/api/teacher/assignments/${ids.closed}`,
    { data: { status: "closed" } },
  );
  expect(closing.ok()).toBe(true);
  await teacher.close();

  await page.goto("/me");
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText(names.first);
  const finished = page.getByRole("region", { name: "Đã xong hoặc đã đóng" });
  await expect(finished.getByText("Đã đóng", { exact: true })).toBeVisible();
  await expectNoOverflow(page);
  await page.screenshot({ path: test.info().outputPath("me.png"), fullPage: true });

  await finished.getByRole("link").click();
  await expect(page.getByText(/Bài tập này đã đóng/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Nộp bài" })).toHaveCount(0);

  await page.goto("/join");
  await expect(page.getByText(/nhập đúng tên cũ/)).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("join.png") });
  await context.close();
});
