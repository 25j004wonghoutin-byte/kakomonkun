"use client";

import { QuestionImage } from "@/components/question-image";
import type { ReactNode, Ref } from "react";
import { QuestionChoiceContent } from "@/components/question-choice-content";
import { AnswerStateMark } from "@/components/ui";

export type QuizQuestion = {
  id: string;
  text: string;
  imagePath: string | null;
  exam: {
    code: string;
    name: string;
  };
  category: {
    code: string;
    name: string;
  };
  displayMode: "standard" | "official_scan" | "course_scan";
  source: {
    label: string;
    url: string;
  } | null;
  choices: Array<{
    id: string;
    label: string;
    text: string;
  }>;
};

export type QuizAnswerResult = {
  isCorrect: boolean;
  explanation: string | null;
  correctChoice: {
    id: string;
    label: string;
    text: string;
  };
};

type QuizQuestionCardProps = {
  title: string;
  headingRef?: Ref<HTMLHeadingElement>;
  description: string;
  question: QuizQuestion | null;
  selectedChoiceId: string | null;
  answerResult: QuizAnswerResult | null;
  animateAnswerResult?: boolean;
  loading: boolean;
  answering: boolean;
  error: string;
  onSelectChoice: (choiceId: string) => void;
  onSubmit: () => void;
  headerAction?: ReactNode;
  resultNotice?: ReactNode;
  resultExtra?: ReactNode;
  resultActions?: ReactNode;
};

export function QuizQuestionCard({
  title,
  headingRef,
  description,
  question,
  selectedChoiceId,
  answerResult,
  animateAnswerResult = false,
  loading,
  answering,
  error,
  onSelectChoice,
  onSubmit,
  headerAction,
  resultNotice,
  resultExtra,
  resultActions,
}: QuizQuestionCardProps) {
  const courseScan = question?.displayMode === "course_scan";
  const officialScan = Boolean((question?.displayMode === "official_scan" || courseScan) && question?.imagePath);

  return (
    <section className="question-card">
      <div className="question-heading">
        <div>
          <h1 ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="scroll-mt-24 focus:outline-none lg:scroll-mt-6">{title}</h1>
          {question ? (
            <p className="question-meta">
              <span>{question.exam.name}</span>
              <span>{question.category.name}</span>
            </p>
          ) : null}
        </div>
        {headerAction}
      </div>

      <p className="mt-3 text-xs font-bold leading-5 text-slate-500">{description}</p>

      {error ? (
        <div
          role="alert"
          className="mt-5 rounded-md border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-700"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <div
          role="status"
          className="mt-7 rounded-md border border-slate-200 bg-slate-50 p-6 text-sm font-bold text-slate-500"
        >
          問題を読み込んでいます...
        </div>
      ) : question ? (
        <div className="mt-7">
          {!officialScan ? (
            <div className="flex min-w-0 gap-4">
              <span className="mt-0.5 text-base font-black text-blue-700">Q.</span>
              <p className="min-w-0 whitespace-pre-wrap break-words text-sm font-bold leading-7 text-slate-900 [overflow-wrap:anywhere]">
                {question.text}
              </p>
            </div>
          ) : null}

          {question.imagePath ? (
            <div className="question-body">
              <QuestionImage
                src={question.imagePath}
                alt={officialScan ? question.text : "問題の図"}
              />
            </div>
          ) : null}

          {question.source ? (
            <p className="question-source">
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

          <div
            className={
              officialScan
                ? "mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4"
                : "mt-4 divide-y divide-slate-200"
            }
          >
            {question.choices.map((choice) => {
              const chosen = selectedChoiceId === choice.id;
              const correct = answerResult?.correctChoice.id === choice.id;
              const wrong = Boolean(answerResult && chosen && !correct);
              const delayedCorrectReveal = Boolean(answerResult && !answerResult.isCorrect && correct);

              return (
                <button
                  key={choice.id}
                  type="button"
                  aria-pressed={chosen}
                  disabled={Boolean(answerResult) || answering}
                  onClick={() => onSelectChoice(choice.id)}
                  className={`relative flex min-h-12 w-full items-center gap-3 rounded-md border py-3 text-left text-sm font-normal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ${
                    officialScan ? "justify-center px-12" : "px-3 pr-14"
                  } ${
                    correct
                      ? "border-emerald-200 bg-emerald-50 text-slate-900"
                      : wrong
                        ? "border-rose-200 bg-rose-50 text-slate-900"
                        : officialScan
                          ? chosen
                            ? "border-blue-500 bg-blue-50 text-blue-950 ring-2 ring-blue-100"
                            : "border-slate-200 text-slate-700 hover:border-blue-300 hover:bg-blue-50"
                          : "border-transparent text-slate-700 hover:bg-blue-50 disabled:hover:bg-transparent"
                  }`}
                >
                  {officialScan ? (
                    <span className="text-base font-black">{choice.label}</span>
                  ) : (
                    <>
                      <span
                        className={`grid size-5 shrink-0 place-items-center rounded-full border text-xs ${
                          chosen && !answerResult
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-slate-400 bg-white text-slate-500"
                        }`}
                      >
                        {chosen && !answerResult ? (
                          <span className="size-2 rounded-full bg-white" />
                        ) : null}
                      </span>
                      <span className="shrink-0 text-xs font-black text-slate-500">
                        {choice.label}
                      </span>
                      <QuestionChoiceContent text={choice.text} label={choice.label} />
                    </>
                  )}
                  {correct || wrong ? (
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2">
                      <AnswerStateMark
                        state={correct ? "correct" : "incorrect"}
                        animate={animateAnswerResult}
                        delayed={delayedCorrectReveal}
                      />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {!answerResult ? (
            <div className="mt-7 flex justify-end border-t border-slate-200 pt-6">
              <button
                type="button"
                disabled={!selectedChoiceId || answering}
                onClick={onSubmit}
                className="app-primary min-w-36"
              >
                {answering ? "判定中..." : "回答する"}
              </button>
            </div>
          ) : (
            <div className="mt-7 border-t border-slate-200 pt-6">
              <div
                className={`rounded-md border p-5 ${
                  answerResult.isCorrect
                    ? "border-emerald-200 bg-emerald-50"
                    : "border-rose-200 bg-rose-50"
                } ${animateAnswerResult ? "answer-feedback-panel-motion" : ""}`}
                role="status"
                aria-live="polite"
              >
                <div>
                  <p
                    className={`text-lg font-black ${
                      answerResult.isCorrect ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {answerResult.isCorrect ? "正解です" : "不正解です"}
                  </p>
                  <p className="mt-1 text-sm font-bold text-slate-700">
                    正解は {answerResult.correctChoice.label} です。
                  </p>
                </div>
              </div>

              {resultNotice}

              <div className="mt-5 rounded-md border border-emerald-200 bg-emerald-50 p-4">
                <div className="text-sm font-black text-emerald-700">解説</div>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-700">
                  {courseScan ? null : answerResult.explanation ?? "この問題の解説はまだ登録されていません。"}
                </p>
              </div>

              {resultExtra}
              {resultActions ? (
                <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
                  {resultActions}
                </div>
              ) : null}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-7 rounded-md border border-slate-200 bg-slate-50 p-6 text-sm font-bold text-slate-500">
          表示できる問題がありません。
        </div>
      )}
    </section>
  );
}
