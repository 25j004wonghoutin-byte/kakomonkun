import { ALGORITHM_FINAL_ACCESS_MESSAGE, canAccessAlgorithmFinal, isFinalExamSessionRequest } from "@/lib/algorithm-final-practice";
import { getCurrentUser } from "@/lib/auth";
import { forbidden, unauthorized } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { finishPracticeSession, LearningEventError } from "@/lib/titles/learning-events";

export async function POST(
  request: Request,
  context: { params: Promise<{ sessionId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const finalExam = isFinalExamSessionRequest(request);
  if (finalExam && !canAccessAlgorithmFinal(user)) return forbidden(ALGORITHM_FINAL_ACCESS_MESSAGE);

  const { sessionId } = await context.params;
  try {
    const result = await prisma.$transaction((tx) => finishPracticeSession(
      tx, { id: user.id, isStudent: user.role.name === "student" }, sessionId, new Date(), finalExam,
    ), { timeout: 30_000 });
    return Response.json(result);
  } catch (cause) {
    if (cause instanceof LearningEventError) return Response.json({ error: cause.message }, { status: cause.status });
    throw cause;
  }
}
