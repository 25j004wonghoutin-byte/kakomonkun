import Link from "next/link";
import { StudentShell } from "@/components/student-shell";
import { FINAL_EXAMS, FINAL_EXAM_CODES, INTELLECTUAL_PROPERTY_FINAL_CODE, INTELLECTUAL_PROPERTY_PDF_URL } from "@/lib/final-exam-practice";
import { getStudentIdentity } from "@/lib/me";
import { prisma } from "@/lib/prisma";
import { requireFinalExamStudent } from "./access";
import { StartFinalExam } from "./start-final-exam";

export const metadata = { title: "期末テスト" };

export default async function FinalExamsPage() {
  const user = await requireFinalExamStudent("/final-exams");
  const exams = await prisma.exam.findMany({
    where: { code: { in: FINAL_EXAM_CODES }, isActive: true },
    select: {
      code: true,
      _count: { select: { questions: { where: { status: "published", deletedAt: null } } } },
      practiceSessions: {
        where: { userId: user.id, status: "in_progress" },
        orderBy: { updatedAt: "desc" },
        take: 6,
        select: { id: true, answeredCount: true, questionCount: true },
      },
    },
  });
  const examsByCode = new Map(exams.map((exam) => [exam.code, exam]));

  return (
    <StudentShell identity={getStudentIdentity(user)}>
      <div className="mx-auto w-full max-w-4xl">
        <h1 className="text-3xl font-black text-slate-950">期末テスト</h1>
        {FINAL_EXAMS.map(({ code, category, title, questionCount }) => {
          const exam = examsByCode.get(code);
          const available = (exam?._count.questions ?? 0) >= questionCount;
          return (
            <section key={code} aria-labelledby={code} className="mt-6">
              <h2 id={code} className="text-xl font-black text-slate-950">{category}</h2>
              <div className="mt-3 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="font-black text-slate-950">{title}</h3>
                    <p className="mt-1 text-sm leading-6 text-slate-600">
                      全{questionCount}問・選択式。回答後に正解を確認できます。
                    </p>
                    {code === INTELLECTUAL_PROPERTY_FINAL_CODE && available ? (
                      <a
                        href={INTELLECTUAL_PROPERTY_PDF_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex min-h-11 items-center rounded text-sm font-bold text-blue-800 underline underline-offset-4 hover:text-blue-950"
                      >
                        設問と正解のPDFを開く
                      </a>
                    ) : null}
                  </div>
                  <StartFinalExam examCode={code} questionCount={questionCount} available={available} />
                </div>
                {(exam?.practiceSessions.length ?? 0) > 0 ? (
                  <ul aria-label={category + "の中断した期末テスト"} className="mt-4 divide-y divide-slate-200 border-t border-slate-200">
                    {exam?.practiceSessions.map(({ id, answeredCount, questionCount }) => (
                      <li key={id} className="flex items-center justify-between gap-3 py-2">
                        <span className="text-sm text-slate-600">{answeredCount} / {questionCount} 問回答済み</span>
                        <Link href={"/final-exams/" + id} className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-bold text-blue-800 hover:bg-slate-50">
                          続きから解く
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </section>
          );
        })}
      </div>
    </StudentShell>
  );
}
