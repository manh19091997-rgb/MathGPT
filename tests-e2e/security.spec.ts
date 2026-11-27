import { expect, test, request as playwrightRequest } from "@playwright/test";

/**
 * Kiểm thử bảo mật (Phần XV bổ sung + Phần XII – đặc tả):
 *
 *  - Học sinh không xem được đáp án chuẩn / lời giải / gợi ý quá cấp.
 *  - Học sinh không truy cập được bài làm của học sinh khác.
 *  - Học sinh không truy cập được sau khi lớp đóng.
 *  - Giáo viên không truy cập được lớp không thuộc quyền sở hữu.
 *  - API từ chối khi chưa đăng nhập.
 *  - Giới hạn số lần thử mã lớp.
 */

const stamp = Date.now();
const teacherEmail = `e2e-bao-mat-${stamp}@example.com`;
const teacherPassword = "MatKhauBaoMat123!";

let classCode = "";
let assignmentId = "";
let teacherCookie = "";
let studentACookie = "";

test.describe.configure({ mode: "serial" });

test("Chuẩn bị: giáo viên tạo lớp + bài có đáp án bí mật", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Chưa có tài khoản?" }).click();
  await page.getByLabel("Tên hiển thị").fill("GV Bao Mat");
  await page.getByLabel("Email").fill(teacherEmail);
  await page.getByLabel("Mật khẩu").fill(teacherPassword);
  await page.getByRole("button", { name: "Đăng ký", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();

  await page.goto("/classes/new");
  await page.getByLabel("Tên lớp").fill(`Lop Bao Mat ${stamp}`);
  await page.getByRole("button", { name: "7", exact: true }).click();
  const [response] = await Promise.all([
    page.waitForResponse(
      (res) =>
        res.url().includes("/api/teacher/classes") &&
        res.request().method() === "POST",
    ),
    page.getByRole("button", { name: "Tạo lớp", exact: true }).click(),
  ]);
  expect(response.status()).toBe(201);
  await expect(page).toHaveURL(/\/classes\/[0-9a-f-]+$/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Mã tham gia" })).toBeVisible();
  classCode = (await page.locator("p.tracking-\\[0\\.3em\\]").innerText()).trim();

  await page.goto("/assignments/new");
  await page.getByLabel("Tên bài tập").fill(`Bai Bao Mat ${stamp}`);
  await page.getByLabel("Nội dung đề bài").fill("Giải phương trình: 3x + 5 = 20");
  await page.getByLabel("Đáp án chuẩn").fill("DAP-AN-BI-MAT-XYZ");
  await page.getByRole("textbox", { name: /Cấp 4 – Lời giải/ }).fill("LOI-GIAI-BI-MAT-XYZ");
  // Mức gợi ý tối đa: cấp 2 (học sinh KHÔNG được xem cấp 3–4).
  await page.getByLabel("Mức gợi ý tối đa").selectOption("2");
  await page.getByRole("button", { name: "Duyệt và xuất bản" }).click();
  await expect(page.getByText("Đã giao", { exact: true })).toBeVisible();

  assignmentId = new URL(page.url()).pathname.split("/").pop()!;
  teacherCookie = (await page.context().cookies())
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");
});

test("Học sinh KHÔNG thấy đáp án, lời giải, gợi ý vượt cấp", async ({ page }) => {
  await page.goto(`/join?code=${classCode}`);
  await page.getByLabel("Tên hiển thị").fill(`HS Bao Mat A ${stamp}`);
  await page.getByRole("button", { name: "Tham gia lớp" }).click();
  await page.getByText(/Bai Bao Mat/).first().click();
  await expect(page.getByText("3x + 5 = 20")).toBeVisible();

  // Toàn bộ trang KHÔNG được chứa dữ liệu bí mật.
  const bodyText = await page.locator("body").innerText();
  expect(bodyText).not.toContain("DAP-AN-BI-MAT-XYZ");
  expect(bodyText).not.toContain("LOI-GIAI-BI-MAT-XYZ");

  // Nút gợi ý cấp 3–4 bị khóa (giáo viên chỉ cho phép cấp 2).
  const hint3 = page.getByRole("button", { name: /Cấp 3/ });
  await expect(hint3).toBeDisabled();
  const hint4 = page.getByRole("button", { name: /Cấp 4/ });
  await expect(hint4).toBeDisabled();

  studentACookie = (await page.context().cookies())
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");
});

test("API gợi ý từ chối cấp vượt quyền (kể cả gọi trực tiếp)", async ({ request }) => {
  // Học sinh A gọi API xin gợi ý cấp 4 trực tiếp — phải bị từ chối.
  const response = await request.post(
    `/api/student/tutor/${assignmentId}/hint`,
    {
      headers: { Cookie: studentACookie },
      data: { questionId: await getQuestionId(request), level: 4 },
    },
  );
  expect(response.status()).toBe(400);
  const body = await response.json();
  expect(body.error.code).toBe("level_not_allowed");
});

test("Học sinh KHÔNG truy cập được bài làm của học sinh khác", async ({ browser }) => {
  // Học sinh A lưu bước giải riêng.
  const contextA = await browser.newContext();
  await contextA.addCookies(parseCookies(studentACookie, "localhost"));
  const pageA = await contextA.newPage();
  await pageA.goto(`/join?code=${classCode}`);
  await pageA.getByLabel("Tên hiển thị").fill(`HS Bao Mat B ${stamp}`);
  await pageA.getByRole("button", { name: "Tham gia lớp" }).click();
  await pageA.getByText(/Bai Bao Mat/).first().click();
  await pageA.locator("ol li textarea").first().fill("BUOC-CUA-HOC-SINH-B");
  await pageA.getByRole("button", { name: "Lưu tiến độ" }).click();
  await expect(pageA.getByText("Đã lưu tiến độ!")).toBeVisible();
  await contextA.close();

  // Học sinh C mở cùng bài — KHÔNG thấy bước của B.
  const contextC = await browser.newContext();
  const pageC = await contextC.newPage();
  await pageC.goto(`/join?code=${classCode}`);
  await pageC.getByLabel("Tên hiển thị").fill(`HS Bao Mat C ${stamp}`);
  await pageC.getByRole("button", { name: "Tham gia lớp" }).click();
  await pageC.getByText(/Bai Bao Mat/).first().click();
  const bodyText = await pageC.locator("body").innerText();
  expect(bodyText).not.toContain("BUOC-CUA-HOC-SINH-B");
  await contextC.close();
});

test("API từ chối khi chưa đăng nhập", async ({ request }) => {
  const noAuth = await request.get("/api/teacher/classes");
  expect(noAuth.status()).toBe(401);

  const studentList = await request.post(`/api/student/submissions/${assignmentId}/save`, {
    data: { questions: [] },
  });
  expect(studentList.status()).toBe(401);
});

test("Giáo viên khác KHÔNG truy cập được lớp không thuộc quyền", async ({ request }) => {
  // Đăng ký giáo viên thứ hai qua API.
  const api = await playwrightRequest.newContext();
  const signup = await api.post("/api/teacher/signup", {
    data: {
      email: `e2e-gv-khac-${stamp}@example.com`,
      password: "MatKhauKhac123!",
      displayName: "GV Khac",
    },
  });
  expect(signup.ok()).toBe(true);

  // Không sửa được lớp của giáo viên gốc.
  const patch = await api.patch(`/api/teacher/classes/${await getClassId(request)}`, {
    data: { name: "Bi Hack" },
  });
  expect(patch.status()).toBe(404);

  // Không xem được bài tập của giáo viên gốc.
  const report = await api.get("/api/teacher/assignments");
  expect(report.status()).toBe(200);
  const body = await report.json();
  expect(body.assignments).toHaveLength(0);
  await api.dispose();
});

test("Học sinh không vào được lớp đã đóng", async ({ request }) => {
  // Giáo viên đóng lớp.
  const patch = await request.patch(`/api/teacher/classes/${await getClassId(request)}`, {
    headers: { Cookie: teacherCookie },
    data: { status: "closed" },
  });
  expect(patch.ok()).toBe(true);

  // Học sinh mới thử tham gia → bị từ chối.
  const join = await request.post("/api/student/join", {
    data: { classCode, displayName: `HS Muon ${stamp}` },
  });
  expect(join.status()).toBe(400);
  const body = await join.json();
  expect(body.error.code).toBe("class_closed");
});

test("Giới hạn số lần thử mã lớp", async ({ request }) => {
  let blocked = false;
  for (let i = 0; i < 12; i += 1) {
    const response = await request.post("/api/student/join", {
      data: { classCode: "ZZZZ2222", displayName: `Doan Ma ${i}` },
    });
    if (response.status() === 429) {
      blocked = true;
      break;
    }
  }
  expect(blocked).toBe(true);
});

// ===================== Tiện ích =====================

async function getQuestionId(
  request: import("@playwright/test").APIRequestContext,
): Promise<string> {
  // Lấy questionId từ dữ liệu RSC trong HTML trang làm bài.
  const response = await request.get(`/work/${assignmentId}`, {
    headers: { Cookie: studentACookie },
  });
  const html = await response.text();
  // Dạng escape của RSC payload: \"id\":\"<uuid>\",\"position\":1
  const escaped = html.match(
    /\\"id\\":\\"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\\",\\"position\\":/,
  );
  if (escaped) return escaped[1];
  // Dạng JSON thường.
  const plain = html.match(
    /"id":"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})","position":/,
  );
  if (plain) return plain[1];
  throw new Error("Không tìm thấy questionId trong trang làm bài");
}

async function getClassId(
  request: import("@playwright/test").APIRequestContext,
): Promise<string> {
  const response = await request.get("/api/teacher/classes", {
    headers: { Cookie: teacherCookie },
  });
  const body = await response.json();
  return body.classes[0].id;
}

function parseCookies(header: string, domain: string) {
  return header
    .split("; ")
    .filter(Boolean)
    .map((pair) => {
      const [name, ...rest] = pair.split("=");
      return {
        name: name.trim(),
        value: rest.join("="),
        domain,
        path: "/",
      };
    });
}
