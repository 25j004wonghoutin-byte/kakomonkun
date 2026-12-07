import { FINAL_EXAM_ACCESS_MESSAGE, isFinalExamCode, canAccessFinalExams, isFinalExamSessionRequest } from "@/lib/final-exam-practice";
import { getCurrentUser } from "@/lib/auth";
import { forbidden, notFound, unauthorized } from "@/lib/http";
import { getQuestionPresentation } from "@/lib/official-question";
import { prisma } from "@/lib/prisma";
import { countPracticeReviewItems } from "@/lib/review-notebook/read";

export async function GET(
  request: Request,
  context: { params: Promise<{ sessionId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const finalExam = isFinalExamSessionRequest(request);
  if (finalExam && !canAccessFinalExams(user)) return forbidden(FINAL_EXAM_ACCESS_MESSAGE);

  const { sessionId } = await context.params;
  const session = await prisma.practiceSession.findUnique({
    where: { id: sessionId },
    include: {
      exam: true,
      sessionQuestions: {
        orderBy: { orderNo: "asc" },
        include: {
          question: {
            include: {
              category: {
                select: {
                  code: true,
                  name: true,
                },
              },
              choices: {
                orderBy: { sortOrder: "asc" },
                select: {
                  id: true,
                  choiceLabel: true,
                  choiceText: true,
                  sortOrder: true,
                  isCorrect: true,
                },
              },
            },
          },
        },
      },
      answers: {
        orderBy: { orderNo: "asc" },
        select: {
          questionId: true,
          selectedChoiceId: true,
          selectedChoiceIds: true,
          isCorrect: true,
          orderNo: true,
        },
      },
    },
  });

  if (!session) return notFound("Practice session not found");
  const coursePractice = isFinalExamCode(session.exam.code);
  if (coursePractice !== finalExam) return notFound("Practice session not found");
  if (session.userId !== user.id && (coursePractice || user.role.name !== "teacher")) return forbidden();

  const answers = new Map(session.answers.map((answer) => [answer.questionId, answer]));
  const reviewNotebookCount = !coursePractice && user.role.name === "student" && session.userId === user.id
    ? await countPracticeReviewItems(prisma, user.id, sessionId) : null;

  return Response.json({
    id: session.id,
    status: session.status,
    exam: { code: session.exam.code, name: session.exam.name },
    questionCount: session.questionCount,
    answeredCount: session.answeredCount,
    correctCount: session.correctCount,
    earnedPoints: session.earnedPoints,
    reviewNotebookCount,
    questions: session.sessionQuestions.map(({ orderNo, question }) => ({
      id: question.id,
      orderNo,
      text: question.questionText,
      imagePath: question.imagePath,
      multipleChoice: coursePractice && question.questionType === "multiple_choice",
      category: question.category,
      ...getQuestionPresentation(question),
      choices: question.choices.map((choice) => ({
        id: choice.id,
        choiceLabel: choice.choiceLabel,
        choiceText: choice.choiceText,
        sortOrder: choice.sortOrder,
      })),
      answer: buildAnswer(question.choices, answers.get(question.id), coursePractice ? question.explanation : undefined),
    })),
  }, { headers: { "Cache-Control": "private, no-store, max-age=0", Vary: "Cookie" } });
}

function buildAnswer(
  choices: Array<{
    id: string;
    choiceLabel: string;
    choiceText: string;
    isCorrect: boolean;
  }>,
  answer:
    | {
        selectedChoiceId: string;
        selectedChoiceIds: string[];
        isCorrect: boolean;
        orderNo: number;
      }
    | undefined,
  explanation?: string | null,
) {
  if (!answer) return null;

  const { selectedChoiceIds, ...singleAnswer } = answer;
  const correctChoices = choices.filter((choice) => choice.isCorrect).map(({ id, choiceLabel, choiceText }) => ({ id, choiceLabel, choiceText }));

  return {
    ...singleAnswer,
    ...(selectedChoiceIds?.length > 0 ? { selectedChoiceIds, correctChoices } : {}),
    ...(explanation !== undefined ? { explanation } : {}),
    correctChoice: correctChoices[0] ?? null,
  };
}
