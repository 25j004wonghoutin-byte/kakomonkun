import Link from "next/link";
import { redirect } from "next/navigation";
import { StudentShell } from "@/components/student-shell";
import {
  ALGORITHM_FINAL_EXAM_CODE,
  ALGORITHM_FINAL_QUESTION_COUNT,
  ALGORITHM_FINAL_TITLE,
} from "@/lib/algorithm-final-practice";
import { getCurrentUser } from "@/lib/auth";
import { getStudentIdentity } from "@/lib/me";
import { prisma } from "@/lib/prisma";
import { StartFinalExam } from "./start-final-exam";

export const metadata = { title: "期末テスト" };

export default async function FinalExamsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=%2Ffinal-exams");
  if (user.role.name !== "student") redirect("/teacher");

  const [exam, activeSessions] = await Promise.all([
    prisma.exam.findUnique({
      where: { code: ALGORITHM_FINAL_EXAM_CODE },
      select: {
        isActive: true,
        _count: { select: { questions: { where: { status: "published", deletedAt: null } } } },
      },
    }),
    prisma.practiceSession.findMany({
      where: { userId: user.id, exam: { code: ALGORITHM_FINAL_EXAM_CODE }, status: "in_progress" },
      orderBy: { updatedAt: "desc" },
      take: 6,
      select: { id: true, answeredCount: true, questionCount: true },
    }),
  ]);
  const available = Boolean(exam?.isActive && exam._count.questions >= ALGORITHM_FINAL_QUESTION_COUNT);

  return (
    <StudentShell identity={getStudentIdentity(user)}>
      <div className="mx-auto w-full max-w-4xl">
        <h1 className="text-3xl font-black text-slate-950">期末テスト</h1>
        <section aria-labelledby="algorithm-title" className="mt-6">
          <h2 id="algorithm-title" className="text-xl font-black text-slate-950">アルゴリズム</h2>
          <div className="mt-3 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-black text-slate-950">{ALGORITHM_FINAL_TITLE}</h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  全{ALGORITHM_FINAL_QUESTION_COUNT}問・選択式。回答後に正解と解説を確認できます。
                </p>
              </div>
              <StartFinalExam available={available} />
            </div>
            {activeSessions.length > 0 ? (
              <ul aria-label="中断した期末テスト" className="mt-4 divide-y divide-slate-200 border-t border-slate-200">
                {activeSessions.map(({ id, answeredCount, questionCount }) => (
                  <li key={id} className="flex items-center justify-between gap-3 py-2">
                    <span className="text-sm text-slate-600">{answeredCount} / {questionCount} 問回答済み</span>
                    <Link href={`/final-exams/${id}`} className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-bold text-blue-800 hover:bg-slate-50">
                      続きから解く
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </section>
      </div>
    </StudentShell>
  );
}
