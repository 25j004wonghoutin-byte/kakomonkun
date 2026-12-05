"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { StudentShell } from "@/components/student-shell";
import { PracticeReviewLink } from "@/components/practice-review-link";
import { ErrorCard, LoadingCard } from "@/components/ui";
import { ALGORITHM_FINAL_EXAM_CODE, FINAL_EXAM_SESSIONS_API, practiceSectionHref } from "@/lib/algorithm-final-practice";
import { readJsonResponse } from "@/lib/read-json-response";

type ResultSession = {
  id: string;
  exam: { code: string; name: string };
  questionCount: number;
  answeredCount: number;
  correctCount: number;
  earnedPoints: number;
  reviewNotebookCount: number | null;
};

export default function PracticeResultPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const sessionApi = usePathname()?.startsWith("/final-exams/") ? FINAL_EXAM_SESSIONS_API : "/api/practice/sessions";
  const [session, setSession] = useState<ResultSession | null>(null);
  const [error, setError] = useState<{ sessionId: string; message: string } | null>(null);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    fetch(`${sessionApi}/${sessionId}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const data = await readJsonResponse<ResultSession & { error?: string }>(response);
        if (!response.ok) throw new Error(data?.error ?? "結果を読み込めませんでした。");
        if (!data) throw new Error("結果を読み込めませんでした。");
        return data;
      })
      .then(data => { if (active) setSession(data); })
      .catch((cause) => { if (active) setError({ sessionId, message: cause instanceof Error ? cause.message : "結果を読み込めませんでした。" }); });
    return () => { active = false; controller.abort(); };
  }, [sessionApi, sessionId]);

  if (error?.sessionId === sessionId) {
    return (
      <StudentShell>
        <ErrorCard message={error.message} />
      </StudentShell>
    );
  }

  if (!session || session.id !== sessionId) {
    return (
      <StudentShell>
        <LoadingCard message="結果を集計しています..." />
      </StudentShell>
    );
  }

  const accuracy =
    session.answeredCount > 0 ? Math.round((session.correctCount / session.answeredCount) * 100) : 0;
  const answeredAllQuestions = session.answeredCount === session.questionCount;
  const coursePractice = session.exam.code === ALGORITHM_FINAL_EXAM_CODE;

  return (
    <StudentShell>
      <div className="mx-auto max-w-3xl">
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white text-center ">
          <div className="bg-slate-50 px-6 py-10 text-slate-950">
            <h1 className="text-3xl font-black sm:text-4xl">
              {coursePractice ? "期末テストの結果" : answeredAllQuestions ? "練習おつかれさまでした！" : "ここまでの結果を保存しました"}
            </h1>
            <p className="mt-2 font-bold text-slate-600">{session.exam.name}</p>
          </div>

          <div className="p-6 sm:p-10">
            <div className={`grid gap-4 sm:grid-cols-2 ${coursePractice ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
              <ResultMetric label="回答数" value={`${session.answeredCount} / ${session.questionCount}`} />
              <ResultMetric label="正解数" value={`${session.correctCount}問`} />
              <ResultMetric label="正答率" value={`${accuracy}%`} />
              {!coursePractice ? <ResultMetric label="獲得ポイント" value={`${session.earnedPoints} pt`} highlight /> : null}
            </div>

            {!coursePractice && !answeredAllQuestions ? (
              <p className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800">
                未完了なため、ポイントを獲得できませんでした。
              </p>
            ) : null}

            <div className="mt-8 h-3 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-blue-600"
                style={{ width: `${accuracy}%` }}
              />
            </div>
            <p className="mt-3 text-sm font-bold text-slate-500">
              {accuracy >= 80
                ? "すばらしい結果です。この調子で続けましょう。"
                : accuracy >= 50
                  ? "よい調子です。間違えた問題を振り返ってみましょう。"
                  : "一歩ずつで大丈夫。繰り返すほど力になります。"}
            </p>

            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              {!coursePractice ? <PracticeReviewLink sessionId={sessionId} reviewNotebookCount={session.reviewNotebookCount} /> : null}
              <Link
                href={practiceSectionHref(session.exam.code)}
                className="rounded-xl bg-blue-600 px-6 py-3 font-black text-white transition hover:bg-blue-700"
              >
                {coursePractice ? "期末テストへ戻る" : "もう一度練習"}
              </Link>
              <Link
                href="/"
                className="rounded-xl border border-slate-300 px-6 py-3 font-black text-slate-700 transition hover:bg-slate-100"
              >
                ホームへ戻る
              </Link>
            </div>
          </div>
        </section>
      </div>
    </StudentShell>
  );
}

function ResultMetric({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className={`rounded-2xl p-5 ${highlight ? "bg-amber-50" : "bg-slate-50"}`}>
      <p className="text-xs font-bold text-slate-500">{label}</p>
      <p className={`mt-2 text-2xl font-black ${highlight ? "text-amber-600" : "text-slate-950"}`}>
        {value}
      </p>
    </div>
  );
}
