import { z } from "zod";

import { OTHER_TOPIC } from "@/lib/topics";


const displayNameSchema = z
  .string()
  .trim()
  .min(1, "Tên không được để trống")
  .max(100, "Tên tối đa 100 ký tự");

export const classNameSchema = z
  .string()
  .trim()
  .min(1, "Tên lớp không được để trống")
  .max(100, "Tên lớp tối đa 100 ký tự");

export const topicNameSchema = z
  .string({ message: "Tên dạng bài không hợp lệ" })
  .transform((name) => name.trim().replace(/\s+/g, " "))
  .pipe(
    z
      .string()
      .min(1, "Tên dạng bài không được để trống")
      .max(100, "Tên dạng bài tối đa 100 ký tự")
      .refine(
        (name) => name.toLowerCase() !== OTHER_TOPIC.toLowerCase(),
        "Tên này dành riêng cho hệ thống",
      ),
  );

const topicSchema = z.string().trim().max(100, "Dạng bài tối đa 100 ký tự").optional();

export const gradeSchema = z
  .number({ message: "Khối lớp không hợp lệ" })
  .int("Khối lớp phải là số nguyên")
  .min(6, "Khối lớp từ 6 đến 9")
  .max(9, "Khối lớp từ 6 đến 9");

export const createTopicSchema = z.object({
  grade: gradeSchema,
  name: topicNameSchema,
});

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

export const teacherLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email không hợp lệ"),
  password: z.string().min(1, "Vui lòng nhập mật khẩu").max(128),
});

export const createClassSchema = z.object({
  name: classNameSchema,
  grade: gradeSchema,
});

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
      return value.status === undefined || value.status === "closed";
    },
    { message: "Chỉ có thể đóng lớp" },
  );

export const joinCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z2-9]{6,12}$/, "Mã lớp không hợp lệ");

export const joinClassSchema = z.object({
  classCode: joinCodeSchema,
  displayName: displayNameSchema,
});

const hintsSchema = z.object({
  1: z.string().trim().max(4000).optional(),
  2: z.string().trim().max(4000).optional(),
  3: z.string().trim().max(4000).optional(),
  4: z.string().trim().max(4000).optional(),
});

export const referenceMaterialSchema = z.object({
  filename: z.string().trim().min(1).max(200),
  text: z.string().max(20000),
});

const referenceMaterialsSchema = z
  .array(referenceMaterialSchema)
  .max(10, "Tối đa 10 tài liệu tham khảo")
  .optional();

export const questionDraftSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Nội dung câu hỏi không được để trống")
    .max(8000, "Câu hỏi tối đa 8000 ký tự"),
  type: z.enum(["tu_luan", "trac_nghiem", "dien_dau"], {
    message: "Loại câu hỏi không hợp lệ",
  }),
  expectedAnswer: z.string().trim().max(8000).optional(),
  referenceSolution: z.string().trim().max(8000).optional(),
  gradingGuide: z.string().trim().max(8000).optional(),
  commonMistakes: z.string().trim().max(8000).optional(),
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

export const createAssignmentSchema = z.object({
  classId: z.string().uuid("Lớp áp dụng không hợp lệ"),
  name: z
    .string()
    .trim()
    .min(1, "Tên bài tập không được để trống")
    .max(200, "Tên bài tập tối đa 200 ký tự"),
  description: z.string().trim().max(4000).optional(),
  topic: topicSchema,
  startAt: z.string().datetime({ offset: true }).nullable().optional(),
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
  problem: questionDraftSchema,
});

export const updateAssignmentSchema = z.object({
  status: z.enum(["published", "closed"], {
    message: "Trạng thái không hợp lệ",
  }),
});

export const editAssignmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Tên bài tập không được để trống")
    .max(200, "Tên bài tập tối đa 200 ký tự"),
  description: z.string().trim().max(4000).optional(),
  topic: topicSchema,
  startAt: z.string().datetime({ offset: true }).nullable().optional(),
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
  problem: questionDraftSchema,
});

export const saveProgressSchema = z.object({
  answer: z
    .string()
    .trim()
    .max(8000, "Bài làm tối đa 8000 ký tự"),
});

export const analyzeAnswerRequestSchema = z.object({
  answer: z
    .string()
    .trim()
    .min(1, "Em cần nhập nội dung trước khi gửi nhé.")
    .max(8000, "Bài làm tối đa 8000 ký tự"),
});

export const hintRequestSchema = z.object({
  level: z
    .number({ message: "Cấp gợi ý không hợp lệ" })
    .int()
    .min(1, "Cấp gợi ý từ 1 đến 4")
    .max(4, "Cấp gợi ý từ 1 đến 4"),
});

export const gradeSubmissionSchema = z.object({
  score: z
    .number({ message: "Điểm không hợp lệ" })
    .min(0, "Điểm không được âm")
    .max(1000, "Điểm quá lớn"),
  note: z.string().trim().max(2000).optional(),
});

export const tutorChatSchema = z.object({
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
