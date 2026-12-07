import "server-only";

import { Prisma } from "../../prisma/generated/client";

import { FINAL_EXAM_CODES } from "./final-exam-practice";
import { PRACTICE_CATEGORIES } from "@/lib/practice-config";
import { prisma } from "@/lib/prisma";
import { getTokyoMonthRange } from "@/lib/tokyo-date";

type CategoryAggregateRow = {
  code: string;
  name: string;
  overall_total: bigint | number;
  overall_correct: bigint | number;
  month_total: bigint | number;
  month_correct: bigint | number;
};

export type ProfileTitleData = {
  id: string;
  name: string;
  description: string | null;
  rarity: string;
};

export type ProfileCategoryStat = {
  code: string;
  name: string;
  overallAccuracy: number;
  overallAnswerCount: number;
  monthAccuracy: number;
  monthAnswerCount: number;
};

export type ProfileRecentActivity = {
  id: string;
  kind: "practice" | "daily";
  title: string;
  detail: string;
  occurredAt: string;
  result: string;
  earnedPoints: number;
};

export type ProfilePointHistory = {
  id: string;
  description: string;
  occurredAt: string;
  points: number;
};

export type ProfilePageData = {
  profile: {
    userId?: string;
    displayName: string;
    avatarUrl: string | null;
    bio: string | null;
    bannerColor?: string;
    totalPoints: number;
    currentTitle: ProfileTitleData | null;
  };
  stats: {
    totalPracticeCount: number;
    totalCorrectCount: number;
    totalAnswerCount: number;
    overallAccuracy: number;
    monthPracticeCount: number;
    monthCorrectCount: number;
    monthAnswerCount: number;
    monthAccuracy: number;
    previousMonthAccuracy: number | null;
    monthPoints: number;
  };
  categoryStats: ProfileCategoryStat[];
  ownedTitles: Array<
    ProfileTitleData & {
      purchasedAt: string;
      equippedAt: string | null;
    }
  >;
  recentActivities: ProfileRecentActivity[];
  pointHistory: ProfilePointHistory[];
};

export async function getStudentProfileData(userId: string): Promise<ProfilePageData> {
  const { monthString, start, end, previousStart } = getTokyoMonthRange();
  const [year, month] = monthString.split("-").map(Number);
  const transactionStart = new Date(Date.UTC(year, month - 1, 1));
  const transactionEnd = new Date(Date.UTC(year, month, 1));

  const [
    profile,
    ownedTitles,
    monthSessions,
    previousMonthSessions,
    monthPointAggregate,
    categoryRows,
    practiceActivities,
    dailyActivities,
    pointTransactions,
  ] = await Promise.all([
    prisma.studentProfile.findUniqueOrThrow({
      where: { userId },
      select: {
        avatarUrl: true,
        bio: true,
        bannerColor: true,
        totalPoints: true,
        totalPracticeCount: true,
        totalCorrectCount: true,
        totalAnswerCount: true,
        user: { select: { displayName: true } },
        currentTitle: {
          select: {
            id: true,
            name: true,
            description: true,
            rarity: true,
          },
        },
      },
    }),
    prisma.userTitle.findMany({
      where: {
        userId,
        title: { isActive: true },
      },
      orderBy: [{ title: { sortOrder: "asc" } }, { purchasedAt: "asc" }],
      select: {
        purchasedAt: true,
        equippedAt: true,
        title: {
          select: {
            id: true,
            name: true,
            description: true,
            rarity: true,
          },
        },
      },
    }),
    prisma.practiceSession.aggregate({
      where: {
        userId,
        status: "completed",
        exam: { code: { notIn: FINAL_EXAM_CODES } },
        completedAt: { gte: start, lt: end },
      },
      _count: { _all: true },
      _sum: { answeredCount: true, correctCount: true },
    }),
    prisma.practiceSession.aggregate({
      where: {
        userId,
        status: "completed",
        exam: { code: { notIn: FINAL_EXAM_CODES } },
        completedAt: { gte: previousStart, lt: start },
      },
      _sum: { answeredCount: true, correctCount: true },
    }),
    prisma.pointTransaction.aggregate({
      where: {
        userId,
        transactionDate: { gte: transactionStart, lt: transactionEnd },
      },
      _sum: { points: true },
    }),
    prisma.$queryRaw<CategoryAggregateRow[]>`
      SELECT
        category.code,
        category.name,
        COUNT(answer.id) AS overall_total,
        COUNT(answer.id) FILTER (WHERE answer.is_correct) AS overall_correct,
        COUNT(answer.id) FILTER (
          WHERE session.completed_at >= ${start}
            AND session.completed_at < ${end}
        ) AS month_total,
        COUNT(answer.id) FILTER (
          WHERE answer.is_correct
            AND session.completed_at >= ${start}
            AND session.completed_at < ${end}
        ) AS month_correct
      FROM practice_answers AS answer
      INNER JOIN practice_sessions AS session ON session.id = answer.session_id
      INNER JOIN exams AS exam ON exam.id = session.exam_id
      INNER JOIN questions AS question ON question.id = answer.question_id
      INNER JOIN question_categories AS category ON category.id = question.category_id
      WHERE session.user_id = ${userId}::uuid
        AND session.status = 'completed'
        AND exam.code NOT IN (${Prisma.join(FINAL_EXAM_CODES)})
      GROUP BY category.code, category.name, category.sort_order
      ORDER BY category.sort_order
    `,
    prisma.practiceSession.findMany({
      where: {
        userId,
        status: "completed",
        exam: { code: { notIn: FINAL_EXAM_CODES } },
        completedAt: { not: null },
      },
      orderBy: { completedAt: "desc" },
      take: 8,
      select: {
        id: true,
        questionCount: true,
        answeredCount: true,
        correctCount: true,
        earnedPoints: true,
        completedAt: true,
        exam: { select: { name: true } },
        answers: {
          select: {
            question: {
              select: {
                category: { select: { name: true } },
              },
            },
          },
        },
      },
    }),
    prisma.dailyQaAnswer.findMany({
      where: { userId },
      orderBy: { answeredAt: "desc" },
      take: 8,
      select: {
        id: true,
        isCorrect: true,
        answeredAt: true,
        answerPointAwarded: true,
        correctPointAwarded: true,
        question: {
          select: {
            exam: { select: { name: true } },
            category: { select: { name: true } },
          },
        },
      },
    }),
    prisma.pointTransaction.findMany({
      where: { userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 16,
      select: {
        id: true,
        points: true,
        reason: true,
        sourceType: true,
        sourceId: true,
        description: true,
        createdAt: true,
      },
    }),
  ]);

  const categoryByCode = new Map(categoryRows.map((row) => [row.code, row]));
  const categoryStats = PRACTICE_CATEGORIES.map((category) => {
    const row = categoryByCode.get(category.code);
    const overallAnswerCount = Number(row?.overall_total ?? 0);
    const overallCorrectCount = Number(row?.overall_correct ?? 0);
    const monthAnswerCount = Number(row?.month_total ?? 0);
    const monthCorrectCount = Number(row?.month_correct ?? 0);

    return {
      code: category.code,
      name: row?.name ?? `${category.label}系`,
      overallAccuracy: calculateAccuracy(overallCorrectCount, overallAnswerCount),
      overallAnswerCount,
      monthAccuracy: calculateAccuracy(monthCorrectCount, monthAnswerCount),
      monthAnswerCount,
    };
  });

  const monthAnswerCount = monthSessions._sum.answeredCount ?? 0;
  const monthCorrectCount = monthSessions._sum.correctCount ?? 0;
  const previousMonthAnswerCount = previousMonthSessions._sum.answeredCount ?? 0;
  const previousMonthCorrectCount = previousMonthSessions._sum.correctCount ?? 0;

  const practiceRecent: ProfileRecentActivity[] = practiceActivities.flatMap((session) => {
    if (!session.completedAt) return [];

    const categoryNames = new Set(
      session.answers.map((answer) => answer.question.category.name.replace(/系$/, "")),
    );
    const categorySuffix =
      categoryNames.size === 1 ? `・${Array.from(categoryNames)[0]}` : "";

    return [
      {
        id: `practice-${session.id}`,
        kind: "practice" as const,
        title: `${session.exam.name}${categorySuffix} ${session.questionCount}問`,
        detail: "過去問練習",
        occurredAt: session.completedAt.toISOString(),
        result: `${session.correctCount} / ${session.answeredCount}`,
        earnedPoints: session.earnedPoints,
      },
    ];
  });

  const dailyRecent: ProfileRecentActivity[] = dailyActivities.map((answer) => ({
    id: `daily-${answer.id}`,
    kind: "daily",
    title: "今日の一問一答",
    detail: `${answer.question.exam.name}・${answer.question.category.name}`,
    occurredAt: answer.answeredAt.toISOString(),
    result: answer.isCorrect ? "正解" : "不正解",
    earnedPoints:
      Number(answer.answerPointAwarded) + Number(answer.correctPointAwarded),
  }));

  const pointHistoryBySource = new Map<string, ProfilePointHistory>();
  for (const transaction of pointTransactions) {
    const sourceKey =
      transaction.sourceType && transaction.sourceId
        ? `${transaction.sourceType}-${transaction.sourceId}`
        : transaction.id;
    const existing = pointHistoryBySource.get(sourceKey);

    if (existing) {
      existing.points += transaction.points;
      continue;
    }

    pointHistoryBySource.set(sourceKey, {
      id: sourceKey,
      description: getPointHistoryDescription(
        transaction.sourceType,
        transaction.reason,
        transaction.description,
      ),
      occurredAt: transaction.createdAt.toISOString(),
      points: transaction.points,
    });
  }

  return {
    profile: {
      userId,
      displayName: profile.user.displayName,
      avatarUrl: profile.avatarUrl,
      bio: profile.bio,
      bannerColor: profile.bannerColor,
      totalPoints: profile.totalPoints,
      currentTitle: profile.currentTitle,
    },
    stats: {
      totalPracticeCount: profile.totalPracticeCount,
      totalCorrectCount: profile.totalCorrectCount,
      totalAnswerCount: profile.totalAnswerCount,
      overallAccuracy: calculateAccuracy(
        profile.totalCorrectCount,
        profile.totalAnswerCount,
      ),
      monthPracticeCount: monthSessions._count._all,
      monthCorrectCount,
      monthAnswerCount,
      monthAccuracy: calculateAccuracy(monthCorrectCount, monthAnswerCount),
      previousMonthAccuracy:
        previousMonthAnswerCount > 0
          ? calculateAccuracy(previousMonthCorrectCount, previousMonthAnswerCount)
          : null,
      monthPoints: monthPointAggregate._sum.points ?? 0,
    },
    categoryStats,
    ownedTitles: ownedTitles.map(({ title, purchasedAt, equippedAt }) => ({
      ...title,
      purchasedAt: purchasedAt.toISOString(),
      equippedAt: equippedAt?.toISOString() ?? null,
    })),
    recentActivities: [...practiceRecent, ...dailyRecent]
      .sort((left, right) => right.occurredAt.localeCompare(left.occurredAt))
      .slice(0, 8),
    pointHistory: Array.from(pointHistoryBySource.values()).slice(0, 5),
  };
}

function calculateAccuracy(correctCount: number, answerCount: number) {
  return answerCount > 0 ? Math.round((correctCount / answerCount) * 100) : 0;
}

function getPointHistoryDescription(
  sourceType: string | null,
  reason: string,
  description: string | null,
) {
  if (sourceType === "practice") return "過去問練習完了";
  if (sourceType === "daily_qa") return "一問一答に回答";
  return description || reason;
}
