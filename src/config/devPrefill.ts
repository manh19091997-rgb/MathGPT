const isDevelopment = process.env.NODE_ENV === "development";

export const DEV_PREFILL = {
  teacherEmail: isDevelopment ? "manh19091997@gmail.com" : "",
  teacherPassword: isDevelopment ? "123456" : "",
  classCode: isDevelopment ? "9KVBQ4JK" : "",
  studentName: isDevelopment ? "Nguyễn Văn An" : "",
};
