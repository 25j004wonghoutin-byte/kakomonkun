"use client";

import { CourseExplanation } from "@/components/course-explanation";
import { isFinalExamCode, FINAL_EXAM_SESSIONS_API, practiceSectionHref } from "@/lib/final-exam-practice";
import { QuestionImage } from "@/components/question-image";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AiExplanationMarkdown } from "@/components/ai-explanation-markdown";
import { QuestionChoiceContent } from "@/components/question-choice-content";
import { StudentShell } from "@/components/student-shell";
import { AnswerStateMark, ErrorCard, LoadingCard } from "@/components/ui";
import { getPracticeCompletionPoints } from "@/lib/practice-config";
import { trackPracticeSave } from "@/lib/pending-practice-saves";
import { readJsonResponse } from "@/lib/read-json-response";

type Choice = {
  id: string;
  choiceLabel: string;
  choiceText: string;
  sortOrder: number;
};

type CorrectChoice = {
  id: string;
  choiceLabel: string;
  choiceText: string;
};

type PracticeAnswerResult = {
  selectedChoiceId: string;
  selectedChoiceIds?: string[];
  correctChoices?: CorrectChoice[];
  isCorrect: boolean;
  correctChoice: CorrectChoice | null;
  explanation?: string | null;
};

type PracticeQuestion = {
  id: string;
  orderNo: number;
  text: string;
  imagePath: string | null;
  multipleChoice?: boolean;
  category: {
    code: string;
    name: string;
  };
  displayMode: "standard" | "official_scan" | "course_scan";
  source: {
    label: string;
    url: string;
  } | null;
  choices: Choice[];
  answer: PracticeAnswerResult | null;
};

type Session = {
  id: string;
  status: string;
  exam: { code: string; name: string };
  questionCount: number;
  answeredCount: number;
  correctCount: number;
  questions: PracticeQuestion[];
};

type AiExplanationResult = {
  explanation: string;
  fromCache: boolean;
  modelName: string;
};

export default function PracticeSessionPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const sessionApi = usePathname()?.startsWith("/final-exams/") ? FINAL_EXAM_SESSIONS_API : "/api/practice/sessions";
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedChoiceIds, setSelectedChoiceIds] = useState<string[]>([]);
  const [answerResult, setAnswerResult] = useState<PracticeAnswerResult | null>(null);
  const [aiExplanations, setAiExplanations] = useState<Record<string, AiExplanationResult>>({});
  const [aiErrors, setAiErrors] = useState<Record<string, string>>({});
  const [aiLoadingQuestionId, setAiLoadingQuestionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const questionHeading = useRef<HTMLHeadingElement>(null);
  const questionNavigationPending = useRef(false);
  const answerInFlight = useRef(false);

  useEffect(() => {
    fetch(`${sessionApi}/${sessionId}`)
      .then(async (response) => {
        const data = await readJsonResponse<Session & { error?: string }>(response);
        if (!response.ok) throw new Error(data?.error ?? "練習を読み込めませんでした。");
        if (!data) throw new Error("練習を読み込めませんでした。");
        return data;
      })
      .then((data: Session) => {
        setSession(data);
        const firstUnanswered = data.questions.findIndex((question) => !question.answer);
        const index = firstUnanswered === -1 ? Math.max(0, data.questions.length - 1) : firstUnanswered;
        setCurrentIndex(index);
        setSelectedChoiceIds(getSelectedChoiceIds(data.questions[index]?.answer));
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : "読み込みに失敗しました。"))
      .finally(() => setLoading(false));
  }, [sessionApi, sessionId]);

  useEffect(() => {
    if (!questionNavigationPending.current) return;
    questionNavigationPending.current = false;
    questionHeading.current?.focus({ preventScroll: true });
    questionHeading.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [currentIndex]);

  const question = session?.questions[currentIndex];
  const progress = useMemo(
    () => (session ? Math.round((session.answeredCount / session.questionCount) * 100) : 0),
    [session],
  );

  async function submitAnswer() {
    if (!question || selectedChoiceIds.length === 0 || question.answer || submitting || answerInFlight.current) return;
    answerInFlight.current = true;
    setSubmitting(true);
    setError("");

    try {
      const data = await trackPracticeSave(async () => {
        const response = await fetch(`${sessionApi}/${sessionId}/answer`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            questionId: question.id,
            ...(question.multipleChoice ? { selectedChoiceIds } : { selectedChoiceId: selectedChoiceIds[0] }),
          }),
        });
        const result = await readJsonResponse<PracticeAnswerResult & { error?: string }>(response);
        if (!response.ok) throw new Error(result?.error ?? "回答を保存できませんでした。");
        if (!result) throw new Error("回答を保存できませんでした。");
        return result;
      });

      setAnswerResult(data);
      setSession((current) =>
        current
          ? {
              ...current,
              answeredCount: current.answeredCount + 1,
              correctCount: current.correctCount + (data.isCorrect ? 1 : 0),
              questions: current.questions.map((item) =>
                item.id === question.id
                  ? {
                      ...item,
                      answer: data,
                    }
                  : item,
              ),
            }
          : current,
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "回答を保存できませんでした。");
    } finally {
      answerInFlight.current = false;
      setSubmitting(false);
    }
  }

  async function loadAiExplanation() {
    if (!question || !(answerResult || question.answer)) return;

    setAiLoadingQuestionId(question.id);
    setAiErrors((current) => {
      const next = { ...current };
      delete next[question.id];
      return next;
    });

    try {
      const response = await fetch(`/api/practice/sessions/${sessionId}/ai-explanation`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: question.id }),
      });
      const data = await readJsonResponse<AiExplanationResult & { error?: string }>(response);
      if (!response.ok) throw new Error(data?.error ?? "AI解説を取得できませんでした。");
      if (!data) throw new Error("AI解説を取得できませんでした。");
      if (typeof data.explanation !== "string") throw new Error("AI解説の形式が不正です。");

      setAiExplanations((current) => ({
        ...current,
        [question.id]: {
          explanation: data.explanation,
          fromCache: Boolean(data.fromCache),
          modelName: typeof data.modelName === "string" ? data.modelName : "Gemini",
        },
      }));
    } catch (cause) {
      setAiErrors((current) => ({
        ...current,
        [question.id]: cause instanceof Error ? cause.message : "AI解説を取得できませんでした。",
      }));
    } finally {
      setAiLoadingQuestionId((current) => (current === question.id ? null : current));
    }
  }

  async function finishPractice() {
    if (!session || submitting || answerInFlight.current) return;
    const remaining = session.questionCount - session.answeredCount;
    const completionWarning = isFinalExamCode(session.exam.code)
      ? ""
      : `ここで終了すると、練習完了の${getPracticeCompletionPoints(session.questionCount)}ptは獲得できません。`;
    if (remaining > 0 && !window.confirm(`未回答の問題が${remaining}問あります。${completionWarning}結果を保存して終了しますか？`)) {
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const response = await fetch(`${sessionApi}/${sessionId}/finish`, { method: "POST" });
      const data = await readJsonResponse<{ error?: string }>(response);
      if (!response.ok) throw new Error(data?.error ?? "練習を終了できませんでした。");
      router.push(`${practiceSectionHref(session.exam.code)}/${sessionId}/result`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "練習を終了できませんでした。");
      setSubmitting(false);
    }
  }

  function goToQuestion(index: number) {
    if (!session || submitting || answerInFlight.current) return;
    questionNavigationPending.current = index !== currentIndex;
    setCurrentIndex(index);
    setSelectedChoiceIds(getSelectedChoiceIds(session.questions[index].answer));
    setAnswerResult(null);
    setError("");
  }

  if (loading) {
    return (
      <StudentShell>
        <LoadingCard message="問題を準備しています..." />
      </StudentShell>
    );
  }

  if (error && !session) {
    return (
      <StudentShell>
        <ErrorCard message={error} />
      </StudentShell>
    );
  }

  if (!session || !question) return null;
  const displayedResult = answerResult ?? question.answer;
  const aiExplanation = aiExplanations[question.id];
  const aiError = aiErrors[question.id];
  const aiLoading = aiLoadingQuestionId === question.id;
  const answeredAllQuestions = session.answeredCount === session.questionCount;
  const nextUnansweredIndex = findNextUnansweredIndex(session.questions, currentIndex);
  const coursePractice = isFinalExamCode(session.exam.code);
  const officialScan = question.displayMode === "official_scan" && Boolean(question.imagePath);
  const courseScan = question.displayMode === "course_scan";
  const scanChoiceGroup = officialScan || courseScan;
  const correctLabels = displayedResult?.correctChoices?.map((choice) => choice.choiceLabel).join("、") ?? displayedResult?.correctChoice?.choiceLabel;

  return (
    <StudentShell>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 ref={questionHeading} tabIndex={-1} className="scroll-mt-24 text-2xl font-black text-slate-950 focus:outline-none sm:text-3xl lg:scroll-mt-6">
            {coursePractice ? session.exam.name : `${session.exam.name} 過去問練習`}
          </h1>
        </div>
        <div className="rounded-full bg-white px-4 py-2 text-sm font-black text-slate-700  ring-1 ring-slate-200">
          {currentIndex + 1} / {session.questionCount} 問目
        </div>
      </div>

      <div className="mb-6 h-2 overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-blue-600 transition-[width,transform]"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="question-workspace">
      <section className="rounded-3xl border border-slate-200 bg-white p-6  sm:p-8">
        <p className="mb-3 text-xs font-black text-blue-600">{question.category.name}</p>
        {!officialScan ? (
          <p className="whitespace-pre-wrap text-lg font-bold leading-8 text-slate-950">
            {question.text}
          </p>
        ) : null}

        {question.imagePath ? (
          <div className="mt-5 bg-white">
            <QuestionImage src={question.imagePath} unoptimized={coursePractice} alt={coursePractice ? question.text + "の問題文・解答群" : officialScan ? question.text : "問題の図"} />
          </div>
        ) : null}

        {question.source ? (
          <p className="mt-2 text-right text-xs font-bold text-slate-500">
            出典：
            <a
              href={question.source.url}
              target="_blank"
              rel="noreferrer"
              className="text-blue-700 underline decoration-blue-300 underline-offset-2 hover:text-blue-900"
            >
              {question.source.label}
            </a>
          </p>
        ) : null}

        {courseScan ? <p className="mt-2 text-right text-xs text-slate-500">出典：提供資料「第5章 サンプル問題」</p> : null}

        <div
          className={
            scanChoiceGroup
              ? "mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4"
              : "mt-7 grid gap-3"
          }
        >
          {question.choices.map((choice) => {
            const chosen = selectedChoiceIds.includes(choice.id);
            const correct = displayedResult?.correctChoices?.some(({ id }) => id === choice.id) ?? (displayedResult?.correctChoice?.id === choice.id);
            const wrong = Boolean(displayedResult && chosen && !correct);
            const delayedCorrectReveal = Boolean(displayedResult && !displayedResult.isCorrect && correct);

            return (
              <button
                key={choice.id}
                type="button"
                disabled={Boolean(displayedResult) || submitting}
                aria-pressed={chosen}
                onClick={() => setSelectedChoiceIds((current) => {
                  if (!question.multipleChoice) return [choice.id];
                  return current.includes(choice.id) ? current.filter((id) => id !== choice.id) : [...current, choice.id];
                })}
                className={`relative flex min-h-16 items-center gap-4 rounded-2xl border font-bold transition-colors ${
                  correct
                    ? "border-emerald-400 bg-emerald-50 text-emerald-900"
                    : wrong
                      ? "border-rose-400 bg-rose-50 text-rose-900"
                      : chosen
                        ? "border-blue-500 bg-blue-50 text-blue-950 ring-2 ring-blue-100"
                        : "border-slate-200 hover:border-blue-300 hover:bg-blue-50/50"
                } ${scanChoiceGroup ? "justify-center px-12 text-center sm:px-14" : "px-4 pr-16 text-left sm:pl-5"}`}
              >
                {scanChoiceGroup ? (
                  <span className="text-base font-black">{choice.choiceLabel}</span>
                ) : (
                  <>
                    {choice.choiceLabel !== choice.choiceText ? (
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-slate-100 text-sm font-black">{choice.choiceLabel}</span>
                    ) : null}
                    <QuestionChoiceContent text={choice.choiceText} label={choice.choiceLabel} />
                  </>
                )}
                {correct || wrong ? (
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 sm:right-5">
                    <AnswerStateMark
                      state={correct ? "correct" : "incorrect"}
                      animate={Boolean(answerResult)}
                      delayed={delayedCorrectReveal}
                    />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {displayedResult ? (
          <div
            className={`mt-6 rounded-2xl border p-5 ${
              displayedResult.isCorrect
                ? "border-emerald-200 bg-emerald-50"
                : "border-rose-200 bg-rose-50"
            } ${answerResult ? "answer-feedback-panel-motion" : ""}`}
            role="status"
            aria-live="polite"
          >
            <p className={`font-black ${displayedResult.isCorrect ? "text-emerald-800" : "text-rose-800"}`}>
              {displayedResult.isCorrect ? "正解です！" : "不正解です。次の問題で取り返しましょう。"}
            </p>
            {!displayedResult.isCorrect && displayedResult.correctChoice ? (
              <p className="mt-2 text-sm font-bold leading-6 text-slate-700">
                正解は {correctLabels} です。
              </p>
            ) : null}
            {!coursePractice && displayedResult.explanation ? (
              <p className="mt-2 text-sm leading-6 text-slate-700">{displayedResult.explanation}</p>
            ) : null}
          </div>
        ) : null}

        {courseScan && displayedResult ? <CourseExplanation key={question.id} questionId={question.id} explanation={displayedResult.explanation ?? null} /> : null}

        {displayedResult && !coursePractice ? (
          <div className="mt-4 rounded-2xl border border-sky-200 bg-sky-50 p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="font-black text-sky-900">AI解説</p>
                <p className="mt-1 text-xs font-bold leading-5 text-sky-700">
                  AIによる解説です。内容が不正確な場合があります。
                </p>
              </div>
            </div>

            {aiExplanation ? (
              <AiExplanationMarkdown text={aiExplanation.explanation} className="mt-4" />
            ) : (
              <button
                type="button"
                onClick={loadAiExplanation}
                disabled={aiLoading}
                className="mt-4 rounded-xl bg-sky-600 px-5 py-3 text-sm font-black text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {aiLoading ? "AI解説を作成中..." : "AI解説を作成する"}
              </button>
            )}

            {aiError ? <p className="mt-3 text-sm font-bold text-rose-700">{aiError}</p> : null}
          </div>
        ) : null}

        {error ? <div className="mt-5"><ErrorCard message={error} /></div> : null}

        {submitting ? <p id="practice-save-status" role="status" className="mt-5 text-sm font-bold text-slate-700">処理中です。保存が終わるまでお待ちください。</p> : null}

        <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link
              href={practiceSectionHref(session.exam.code)}
              aria-disabled={submitting}
              onNavigate={(event) => { if (submitting || answerInFlight.current) event.preventDefault(); }}
              className="rounded-xl border border-slate-300 px-5 py-3 text-center text-sm font-black text-slate-700 transition hover:bg-slate-100 aria-disabled:cursor-wait aria-disabled:opacity-50"
            >
              中断する
            </Link>
            {!answeredAllQuestions ? (
              <button
                type="button"
                onClick={finishPractice}
                disabled={submitting}
                className="rounded-xl px-5 py-3 text-sm font-black text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                ここで終了する
              </button>
            ) : null}
          </div>

          {!displayedResult ? (
            <button
              type="button"
              onClick={submitAnswer}
              disabled={selectedChoiceIds.length === 0 || submitting}
              className="rounded-xl bg-blue-600 px-6 py-3 font-black text-white transition hover:bg-blue-700 active:scale-[0.97] motion-reduce:transform-none disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {submitting ? "保存中..." : "回答する"}
            </button>
          ) : !answeredAllQuestions && nextUnansweredIndex !== -1 ? (
            <button
              type="button"
              onClick={() => goToQuestion(nextUnansweredIndex)}
              className="rounded-xl bg-slate-950 px-6 py-3 font-black text-white transition hover:bg-blue-700"
            >
              次の未回答へ
            </button>
          ) : (
            <button
              type="button"
              onClick={finishPractice}
              disabled={submitting}
              className="rounded-xl bg-emerald-600 px-6 py-3 font-black text-white transition hover:bg-emerald-700"
            >
              結果を見る
            </button>
          )}
        </div>
      </section>

      <nav aria-label="問題番号" className="question-number-panel">
        <h2 className="question-number-heading">問題番号</h2>
      <div className="question-number-grid mx-auto mt-5 grid max-w-3xl grid-cols-6 gap-2 sm:grid-cols-10">
        {session.questions.map((item, index) => (
          <button
            key={item.id}
            type="button"
            onClick={() => goToQuestion(index)}
            disabled={submitting}
            aria-label={`${index + 1}問目へ`}
            aria-current={index === currentIndex ? "step" : undefined}
            className={`size-9 rounded-full text-sm font-black transition disabled:cursor-wait disabled:opacity-50 ${
              index === currentIndex
                ? "bg-blue-600 text-white"
                : item.answer?.isCorrect
                  ? "bg-emerald-100 text-emerald-700"
                  : item.answer
                    ? "bg-rose-100 text-rose-700"
                  : "bg-white text-slate-500 ring-1 ring-slate-200"
            }`}
          >
            {index + 1}
          </button>
        ))}
      </div>
      </nav>
      </div>
    </StudentShell>
  );
}

function getSelectedChoiceIds(answer: PracticeAnswerResult | undefined | null) {
  return answer?.selectedChoiceIds ?? (answer ? [answer.selectedChoiceId] : []);
}

function findNextUnansweredIndex(questions: PracticeQuestion[], currentIndex: number) {
  for (let offset = 1; offset <= questions.length; offset += 1) {
    const index = (currentIndex + offset) % questions.length;
    if (!questions[index].answer) return index;
  }
  return -1;
}
