import { redirect } from "next/navigation";

import { getCurrentTeacher } from "@/lib/auth/teacher";
import LoginForm from "@/components/teacher/LoginForm";

export const instant = false;

export default async function LoginPage() {
  const teacher = await getCurrentTeacher();
  if (teacher) redirect("/dashboard");
  return <LoginForm />;
}
