import { z } from "zod";

/**
 * Zod schemas kiểm tra MỌI dữ liệu gửi từ trình duyệt.
 * Không tin bất kỳ trường nào từ phía khách hàng.
 */

/** Tên hiển thị chung (lớp, học sinh). */
const displayNameSchema = z
  .string()
  .trim()
  .min(1, "Tên không được để trống")
  .max(100, "Tên tối đa 100 ký tự");

/** Tên lớp. */
export const classNameSchema = z
  .string()
  .trim()
  .min(1, "Tên lớp không được để trống")
  .max(100, "Tên lớp tối đa 100 ký tự");

/** Khối lớp 6–9. */
export const gradeSchema = z
  .number({ message: "Khối lớp không hợp lệ" })
  .int("Khối lớp phải là số nguyên")
  .min(6, "Khối lớp từ 6 đến 9")
  .max(9, "Khối lớp từ 6 đến 9");

/** Đăng ký tài khoản giáo viên. */
export const teacherSignupSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Email không hợp lệ")
    .max(254, "Email quá dài"),
  password: z
    .string()
    .min(8, "Mật khẩu phải có ít nhất 8 ký tự")
    .max(128, "Mật khẩu tối đa 128 ký tự"),
  displayName: displayNameSchema,
});

/** Đăng nhập giáo viên. */
export const teacherLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email không hợp lệ"),
  password: z.string().min(1, "Vui lòng nhập mật khẩu").max(128),
});

/** Tạo lớp học. */
export const createClassSchema = z.object({
  name: classNameSchema,
  grade: gradeSchema,
});

/** Cập nhật lớp học (đổi tên, đổi khối, đóng lớp). */
export const updateClassSchema = z
  .object({
    name: classNameSchema.optional(),
    grade: gradeSchema.optional(),
    status: z
      .enum(["active", "closed"], {
        message: "Trạng thái không hợp lệ",
      })
      .optional(),
  })
  .refine(
    (value) =>
      value.name !== undefined ||
      value.grade !== undefined ||
      value.status !== undefined,
    { message: "Không có thay đổi nào" },
  )
  .refine(
    (value) => {
      // Chỉ cho phép đổi trạng thái sang "closed" (đóng lớp).
      return value.status === undefined || value.status === "closed";
    },
    { message: "Chỉ có thể đóng lớp" },
  );

/** Mã tham gia lớp. */
export const joinCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z2-9]{6,12}$/, "Mã lớp không hợp lệ");

/** Học sinh tham gia lớp. */
export const joinClassSchema = z.object({
  classCode: joinCodeSchema,
  displayName: displayNameSchema,
});

/** Gợi ý bốn cấp của một câu hỏi (nội dung từng cấp, có thể để trống). */
const hintsSchema = z.object({
  1: z.string().trim().max(4000).optional(),
  2: z.string().trim().max(4000).optional(),
  3: z.string().trim().max(4000).optional(),
  4: z.string().trim().max(4000).optional(),
});

/** Tài liệu tham khảo để AI "tự học" (giáo viên tải lên). */
export const referenceMaterialSchema = z.object({
  filename: z.string().trim().min(1).max(200),
  text: z.string().max(20000),
});

/** Danh sách tài liệu tham khảo (tối đa 10 tài liệu). */
const referenceMaterialsSchema = z
  .array(referenceMaterialSchema)
  .max(10, "Tối đa 10 tài liệu tham khảo")
  .optional();

/** Một câu hỏi trong bài tập. */
export const questionDraftSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Nội dung câu hỏi không được để trống")
    .max(8000, "Câu hỏi tối đa 8000 ký tự"),
  type: z.enum(["tu_luan", "trac_nghiem", "dien_dau"], {
    message: "Loại câu hỏi không hợp lệ",
  }),
  maxScore: z
    .number({ message: "Điểm câu hỏi không hợp lệ" })
    .positive("Điểm câu hỏi phải lớn hơn 0")
    .max(100),
  expectedAnswer: z.string().trim().max(8000).optional(),
  referenceSolution: z.string().trim().max(8000).optional(),
  gradingGuide: z.string().trim().max(8000).optional(),
  commonMistakes: z.string().trim().max(8000).optional(),
  expectedSteps: z.string().trim().max(8000).optional(),
  checkMethod: z.string().trim().max(8000).optional(),
  hints: hintsSchema.optional(),
  problemImagePath: z
    .string()
    .regex(/^uploads\/\d+-[0-9a-f]{16}\.(png|jpg|webp|pdf)$/, "Đường dẫn tệp không hợp lệ")
    .optional(),
  solutionImagePath: z
    .string()
    .regex(/^uploads\/\d+-[0-9a-f]{16}\.(png|jpg|webp|pdf)$/, "Đường dẫn tệp không hợp lệ")
    .optional(),
});

/** Tạo bài tập mới (kèm danh sách câu hỏi). */
export const createAssignmentSchema = z.object({
  classId: z.string().uuid("Lớp áp dụng không hợp lệ"),
  name: z
    .string()
    .trim()
    .min(1, "Tên bài tập không được để trống")
    .max(200, "Tên bài tập tối đa 200 ký tự"),
  description: z.string().trim().max(4000).optional(),
  topic: z.string().trim().max(100).optional(),
  startAt: z.string().datetime({ offset: true }).nullable().optional(),
  dueAt: z.string().datetime({ offset: true }).nullable().optional(),
  maxScore: z
    .number({ message: "Tổng điểm không hợp lệ" })
    .positive("Tổng điểm phải lớn hơn 0")
    .max(1000),
  status: z.enum(["draft", "published"], {
    message: "Trạng thái không hợp lệ",
  }),
  aiEnabled: z.boolean(),
  hintsEnabled: z.boolean(),
  maxHintLevel: z
    .number()
    .int()
    .min(1, "Mức gợi ý từ 1 đến 4")
    .max(4, "Mức gợi ý từ 1 đến 4"),
  showSolutionAfterSubmit: z.boolean(),
  maxAttempts: z.number().int().min(1).max(20),
  allowEditAfterFeedback: z.boolean(),
  answerOpenAt: z.string().datetime({ offset: true }).nullable().optional(),
  referenceMaterials: referenceMaterialsSchema,
  questions: z
    .array(questionDraftSchema)
    .min(1, "Bài tập cần ít nhất một câu hỏi")
    .max(50, "Tối đa 50 câu hỏi mỗi bài"),
});

/** Cập nhật trạng thái bài tập (xuất bản / đóng). */
export const updateAssignmentSchema = z.object({
  status: z.enum(["published", "closed"], {
    message: "Trạng thái không hợp lệ",
  }),
});

/**
 * Sửa nội dung bài tập đã tạo — câu hỏi có thể kèm ID cũ
 * (để cập nhật tại chỗ, không mất lịch sử phản hồi AI).
 */
export const editAssignmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Tên bài tập không được để trống")
    .max(200, "Tên bài tập tối đa 200 ký tự"),
  description: z.string().trim().max(4000).optional(),
  topic: z.string().trim().max(100).optional(),
  startAt: z.string().datetime({ offset: true }).nullable().optional(),
  dueAt: z.string().datetime({ offset: true }).nullable().optional(),
  maxScore: z
    .number({ message: "Tổng điểm không hợp lệ" })
    .positive("Tổng điểm phải lớn hơn 0")
    .max(1000),
  aiEnabled: z.boolean(),
  hintsEnabled: z.boolean(),
  maxHintLevel: z
    .number()
    .int()
    .min(1, "Mức gợi ý từ 1 đến 4")
    .max(4, "Mức gợi ý từ 1 đến 4"),
  showSolutionAfterSubmit: z.boolean(),
  maxAttempts: z.number().int().min(1).max(20),
  allowEditAfterFeedback: z.boolean(),
  answerOpenAt: z.string().datetime({ offset: true }).nullable().optional(),
  referenceMaterials: referenceMaterialsSchema,
  questions: z
    .array(questionDraftSchema.extend({ id: z.string().uuid().optional() }))
    .min(1, "Bài tập cần ít nhất một câu hỏi")
    .max(50, "Tối đa 50 câu hỏi mỗi bài"),
});

/** Một bước giải học sinh nhập. */
export const workStepInputSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Bước giải không được để trống")
    .max(8000, "Mỗi bước tối đa 8000 ký tự"),
});

/** Tiến độ làm một câu hỏi. */
export const questionProgressSchema = z.object({
  questionId: z.string().uuid("Câu hỏi không hợp lệ"),
  finalAnswer: z.string().trim().max(8000).optional(),
  steps: z.array(workStepInputSchema).max(50, "Tối đa 50 bước mỗi câu"),
});

/** Lưu tiến độ làm bài (toàn bộ câu hỏi). */
export const saveProgressSchema = z.object({
  questions: z
    .array(questionProgressSchema)
    .max(50, "Tối đa 50 câu hỏi mỗi bài"),
});

/** Yêu cầu AI phân tích một bước giải. */
export const analyzeStepRequestSchema = z.object({
  questionId: z.string().uuid("Câu hỏi không hợp lệ"),
  steps: z.array(workStepInputSchema).min(1, "Cần ít nhất một bước").max(50),
  stepIndex: z
    .number({ message: "Vị trí bước không hợp lệ" })
    .int()
    .min(0)
    .max(49),
});

/** Yêu cầu gợi ý. */
export const hintRequestSchema = z.object({
  questionId: z.string().uuid("Câu hỏi không hợp lệ"),
  level: z
    .number({ message: "Cấp gợi ý không hợp lệ" })
    .int()
    .min(1, "Cấp gợi ý từ 1 đến 4")
    .max(4, "Cấp gợi ý từ 1 đến 4"),
});

/**
 * Giáo viên chấm điểm chính thức cho một bài nộp (Phần IX):
 * AI chỉ đề xuất — giáo viên là người quyết định điểm cuối cùng.
 */
export const gradeSubmissionSchema = z.object({
  score: z
    .number({ message: "Điểm không hợp lệ" })
    .min(0, "Điểm không được âm")
    .max(1000, "Điểm quá lớn"),
  note: z.string().trim().max(2000).optional(),
});

/** Chat hỏi đáp trực tiếp với gia sư AI. */
export const tutorChatSchema = z.object({
  questionId: z.string().uuid("Câu hỏi không hợp lệ"),
  message: z
    .string()
    .trim()
    .min(1, "Em chưa nhập câu hỏi")
    .max(1000, "Câu hỏi tối đa 1000 ký tự"),
  history: z
    .array(
      z.object({
        role: z.enum(["student", "tutor"]),
        content: z.string().max(2000),
      }),
    )
    .max(20)
    .optional(),
});
