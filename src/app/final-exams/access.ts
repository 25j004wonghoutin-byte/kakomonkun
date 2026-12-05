import { notFound, redirect } from "next/navigation";
import { canAccessAlgorithmFinal } from "@/lib/algorithm-final-practice";
import { getCurrentUser } from "@/lib/auth";

export async function requireAlgorithmFinalStudent(returnTo: string) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=" + encodeURIComponent(returnTo));
  if (user.role.name !== "student") redirect("/teacher");
  if (!canAccessAlgorithmFinal(user)) notFound();
  return user;
}
