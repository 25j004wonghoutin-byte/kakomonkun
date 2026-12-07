import type { Prisma } from "../../../prisma/generated/client";
import { isFinalExamCode } from "../final-exam-practice";
import { getPracticeCompletionPoints } from "../practice-config";
import { getTokyoDate } from "../tokyo-date";
import { lockTitleOwner } from "./unlocks";
import { recordTitleActivity } from "./activity";
import { recordWrongPracticeAnswer } from "../review-notebook/write";

export class LearningEventError extends Error {
  constructor(public readonly status: 400 | 403 | 404 | 409, message: string) {
    super(message);
  }
}

type LearningUser = { id: string; isStudent: boolean };

/** 回答保存と同じtransaction内で呼ぶ。教師には呼ばない。 */
export async function recordTitleAnswer(tx: Prisma.TransactionClient, userId: string, now: Date): Promise<void> {
  await recordTitleActivity(tx, userId, { now, hasAnswered: true });
}

async function lockPracticeSession(tx: Prisma.TransactionClient, user: LearningUser, sessionId: string, finalExam: boolean) {
  await lockTitleOwner(tx, user.id);
  await tx.$queryRaw`SELECT id FROM public.practice_sessions WHERE id = ${sessionId}::uuid FOR UPDATE`;
  const session = await tx.practiceSession.findUnique({ where: { id: sessionId }, include: { exam: { select: { code: true } } } });
  if (!session || isFinalExamCode(session.exam?.code) !== finalExam) {
    throw new LearningEventError(404, "Practice session not found");
  }
  if (session.userId !== user.id) throw new LearningEventError(403, "Forbidden");
  return session;
}

export async function savePracticeAnswer(
  tx: Prisma.TransactionClient,
  user: LearningUser,
  sessionId: string,
  value: { questionId: string; selectedChoiceId?: string; selectedChoiceIds?: string[] },
  now: Date,
  finalExam = false,
) {
  const session = await lockPracticeSession(tx, user, sessionId, finalExam);
  if (session.status !== "in_progress") throw new LearningEventError(409, "Practice session is not active");
  const key = { sessionId, questionId: value.questionId };
  const sessionQuestion = await tx.practiceSessionQuestion.findUnique({ where: { sessionId_questionId: key } });
  if (!sessionQuestion) throw new LearningEventError(400, "Question is not part of this session");
  const existing = await tx.practiceAnswer.findUnique({ where: { sessionId_questionId: key } });
  if (existing) throw new LearningEventError(409, "Question has already been answered");
  const question = await tx.question.findUnique({
    where: { id: value.questionId },
    select: { explanation: true, questionType: true, choices: { orderBy: { sortOrder: "asc" }, select: { id: true, choiceLabel: true, choiceText: true, isCorrect: true } } },
  });
  if (!question) throw new LearningEventError(404, "Question not found");
  const multiple = finalExam && question.questionType === "multiple_choice";
  if (multiple !== (value.selectedChoiceIds !== undefined)) throw new LearningEventError(400, "選択方法が正しくありません。");
  const selectedIds = value.selectedChoiceIds ?? (value.selectedChoiceId ? [value.selectedChoiceId] : []);
  const selected = new Set(selectedIds);
  if (selected.size === 0 || selected.size !== selectedIds.length || selectedIds.some((id) => !question.choices.some((choice) => choice.id === id))) {
    throw new LearningEventError(400, "Selected choice does not belong to the question");
  }
  const correctChoices = question.choices.filter((choice) => choice.isCorrect).map(({ id, choiceLabel, choiceText }) => ({ id, choiceLabel, choiceText }));
  if (!correctChoices.length) throw new LearningEventError(404, "Correct choice is not configured");
  const isCorrect = multiple
    ? correctChoices.length === selected.size && correctChoices.every(({ id }) => selected.has(id))
    : correctChoices.some(({ id }) => selected.has(id));
  const selection = { selectedChoiceId: selectedIds[0], ...(multiple ? { selectedChoiceIds: selectedIds } : {}) };
  await tx.practiceAnswer.create({ data: { ...key, ...selection, isCorrect, orderNo: sessionQuestion.orderNo, answeredAt: now } });
  await tx.practiceSession.update({ where: { id: sessionId }, data: { answeredCount: { increment: 1 }, correctCount: isCorrect ? { increment: 1 } : undefined } });
  if (user.isStudent && !finalExam) await recordTitleAnswer(tx, user.id, now);
  if (user.isStudent && !finalExam && !isCorrect) await recordWrongPracticeAnswer(tx, { userId: user.id, questionId: value.questionId, answeredAt: now });
  return { ...selection, isCorrect, explanation: question.explanation, correctChoice: correctChoices[0], ...(multiple ? { correctChoices } : {}) };
}

export async function finishPracticeSession(tx: Prisma.TransactionClient, user: LearningUser, sessionId: string, now: Date, finalExam = false) {
  const session = await lockPracticeSession(tx, user, sessionId, finalExam);
  if (session.status === "completed") {
    return { sessionId: session.id, correctCount: session.correctCount, answeredCount: session.answeredCount, earnedPoints: session.earnedPoints, alreadyCompleted: true };
  }
  if (session.status !== "in_progress") throw new LearningEventError(409, "Practice session cannot be completed");
  const transactionDate = new Date(`${getTokyoDate(now)}T00:00:00.000Z`);
  const answeredAllQuestions = session.questionCount > 0 && session.answeredCount === session.questionCount;
  const configured = getPracticeCompletionPoints(session.questionCount);
  const earnsPracticePoints = user.isStudent && !finalExam;
  const rewardedToday = earnsPracticePoints && configured > 0 ? await tx.pointTransaction.count({ where: { userId: user.id, reason: "practice_complete", transactionDate } }) : 0;
  const completionPoints = earnsPracticePoints && answeredAllQuestions && configured > 0 && rewardedToday < 2 ? configured : 0;
  const correctBonusPoints = earnsPracticePoints && answeredAllQuestions ? Math.floor(session.correctCount / 10) : 0;
  const earnedPoints = completionPoints + correctBonusPoints;
  // 同じミリ秒・ロック待ちで時刻が逆転しても、確定した終了順を維持する。
  const previous = await tx.practiceSession.findFirst({ where: { userId: user.id, status: "completed" }, orderBy: { completedAt: "desc" }, select: { completedAt: true } });
  const completedAt = new Date(Math.max(+now, previous?.completedAt ? +previous.completedAt + 1 : +now));
  const result = await tx.practiceSession.update({ where: { id: sessionId }, data: { status: "completed", completedAt, earnedPoints } });
  if (completionPoints > 0) await tx.pointTransaction.create({ data: { userId: user.id, points: completionPoints, reason: "practice_complete", sourceType: "practice", sourceId: sessionId, transactionDate, description: "過去問練習完了" } });
  if (correctBonusPoints > 0) await tx.pointTransaction.create({ data: { userId: user.id, points: correctBonusPoints, reason: "practice_correct_bonus", sourceType: "practice", sourceId: sessionId, transactionDate, description: "過去問練習10問正解ボーナス" } });
  if (earnsPracticePoints) {
    await tx.studentProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id, totalPoints: earnedPoints, totalPracticeCount: 1, totalCorrectCount: session.correctCount, totalAnswerCount: session.answeredCount },
      update: { totalPoints: { increment: earnedPoints }, totalPracticeCount: { increment: 1 }, totalCorrectCount: { increment: session.correctCount }, totalAnswerCount: { increment: session.answeredCount } },
    });
    await recordTitleActivity(tx, user.id, { now });
  }
  return { sessionId: result.id, correctCount: result.correctCount, answeredCount: result.answeredCount, earnedPoints: result.earnedPoints, answeredAllQuestions, completionPoints, correctBonusPoints };
}
