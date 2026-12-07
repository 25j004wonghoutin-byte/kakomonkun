import { notFound, redirect } from "next/navigation";
import { canAccessFinalExams } from "@/lib/final-exam-practice";
import { getCurrentUser } from "@/lib/auth";

export async function requireFinalExamStudent(returnTo: string) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=" + encodeURIComponent(returnTo));
  if (user.role.name !== "student") redirect("/teacher");
  if (!canAccessFinalExams(user)) notFound();
  return user;
}
