"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ALGORITHM_FINAL_EXAM_CODE, ALGORITHM_FINAL_QUESTION_COUNT, FINAL_EXAM_SESSIONS_API } from "@/lib/algorithm-final-practice";

export function StartFinalExam({ available }: { available: boolean }) {
  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    if (starting || !available) return;
    setStarting(true);
    setError("");
    try {
      const response = await fetch(FINAL_EXAM_SESSIONS_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ examCode: ALGORITHM_FINAL_EXAM_CODE, questionCount: ALGORITHM_FINAL_QUESTION_COUNT }),
      });
      const data = await response.json();
      if (!response.ok || typeof data.sessionId !== "string") {
        throw new Error("期末テストを開始できませんでした。");
      }
      router.push(`/final-exams/${data.sessionId}`);
    } catch {
      setStarting(false);
      setError("期末テストを開始できませんでした。もう一度お試しください。");
    }
  }

  return (
    <div>
      <button type="button" className="app-primary min-h-11" disabled={!available || starting} onClick={start}>
        {starting ? "準備中…" : available ? "問題を解く" : "準備中"}
      </button>
      {error ? <p role="alert" className="mt-2 text-sm text-rose-700">{error}</p> : null}
    </div>
  );
}
