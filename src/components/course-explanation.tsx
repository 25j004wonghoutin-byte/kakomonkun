"use client";

import { useState } from "react";
import { QuestionImage } from "@/components/question-image";

export function CourseExplanation({ questionId, explanation }: { questionId: string; explanation: string | null }) {
  const [opened, setOpened] = useState(false);
  return (
    <details
      className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-3"
      onToggle={(event) => { if (event.currentTarget.open) setOpened(true); }}
    >
      <summary className="cursor-pointer font-bold text-blue-800">
        {explanation ? "補足解説を見る（本アプリで作成）" : "原本の解説を見る"}
      </summary>
      {explanation ? (
        <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-slate-800">{explanation}</p>
      ) : opened ? (
        <div className="mt-3">
          <QuestionImage src={`/api/final-exams/explanations/${questionId}`} alt="原本の解答・解説" label="解説画像" unoptimized />
        </div>
      ) : null}
    </details>
  );
}
