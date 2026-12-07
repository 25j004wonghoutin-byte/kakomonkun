"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { FINAL_EXAM_SESSIONS_API, type FinalExamOrder } from "@/lib/final-exam-practice";

export function StartFinalExam({ examCode, questionCount, available }: { examCode: string; questionCount: number; available: boolean }) {
  const router = useRouter();
  const startingRef = useRef(false);
  const [starting, setStarting] = useState<FinalExamOrder | null>(null);
  const [error, setError] = useState("");

  async function start(order: FinalExamOrder) {
    if (startingRef.current || !available) return;
    startingRef.current = true;
    setStarting(order);
    setError("");
    try {
      const response = await fetch(FINAL_EXAM_SESSIONS_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ examCode, questionCount, order }),
      });
      const data = await response.json();
      if (!response.ok || typeof data.sessionId !== "string") {
        throw new Error("期末テストを開始できませんでした。");
      }
      router.push("/final-exams/" + data.sessionId);
    } catch {
      startingRef.current = false;
      setStarting(null);
      setError("期末テストを開始できませんでした。もう一度お試しください。");
    }
  }

  if (!available) return <p className="text-sm text-slate-600">準備中</p>;

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="app-primary min-h-11" disabled={starting !== null} onClick={() => start("original")}>
          {starting === "original" ? "準備中…" : "原本順で解く"}
        </button>
        <button type="button" className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60" disabled={starting !== null} onClick={() => start("random")}>
          {starting === "random" ? "準備中…" : "ランダム順で解く"}
        </button>
      </div>
      {error ? <p role="alert" className="mt-2 text-sm text-rose-700">{error}</p> : null}
    </div>
  );
}
