import { FINAL_EXAM_ACCESS_MESSAGE, canAccessFinalExams, isFinalExamSessionRequest } from "@/lib/final-exam-practice";
import { getCurrentUser } from "@/lib/auth";
import { badRequest, forbidden, unauthorized } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { LearningEventError, savePracticeAnswer } from "@/lib/titles/learning-events";

type AnswerBody = {
  questionId?: string;
  selectedChoiceId?: string;
  selectedChoiceIds?: string[];
};

export async function POST(
  request: Request,
  context: { params: Promise<{ sessionId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const finalExam = isFinalExamSessionRequest(request);
  if (finalExam && !canAccessFinalExams(user)) return forbidden(FINAL_EXAM_ACCESS_MESSAGE);

  const { sessionId } = await context.params;
  let body: AnswerBody;
  try {
    body = await request.json();
  } catch {
    return badRequest("Invalid JSON body");
  }

  const { questionId, selectedChoiceId, selectedChoiceIds } = body ?? {};
  const single = typeof selectedChoiceId === "string" && selectedChoiceId.length > 0 && selectedChoiceIds === undefined;
  const multiple = finalExam && selectedChoiceId === undefined && Array.isArray(selectedChoiceIds) &&
    selectedChoiceIds.length > 0 && selectedChoiceIds.every((id) => typeof id === "string" && id.length > 0);
  if (typeof questionId !== "string" || !questionId || (!single && !multiple)) {
    return badRequest("questionId and selected choices are required");
  }

  try {
    const result = await prisma.$transaction((tx) => savePracticeAnswer(
      tx, { id: user.id, isStudent: user.role.name === "student" }, sessionId,
      { questionId, selectedChoiceId, selectedChoiceIds }, new Date(), finalExam,
    ), { timeout: 30_000 });
    return Response.json(result);
  } catch (cause) {
    if (cause instanceof LearningEventError) return Response.json({ error: cause.message }, { status: cause.status });
    throw cause;
  }
}
