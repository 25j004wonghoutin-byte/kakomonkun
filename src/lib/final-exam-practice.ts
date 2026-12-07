import { ALGORITHM_FINAL_EXAM_CODE, ALGORITHM_FINAL_QUESTION_COUNT, ALGORITHM_FINAL_TITLE } from "./algorithm-final-practice";

export const INTELLECTUAL_PROPERTY_FINAL_CODE = "intellectual_property_final";
export const INTELLECTUAL_PROPERTY_PDF_URL = "/api/final-exams/intellectual-property/material";

export const FINAL_EXAMS = [
  { code: ALGORITHM_FINAL_EXAM_CODE, category: "アルゴリズム", title: ALGORITHM_FINAL_TITLE, questionCount: ALGORITHM_FINAL_QUESTION_COUNT },
  { code: INTELLECTUAL_PROPERTY_FINAL_CODE, category: "知的財産概論", title: "課題10〜15", questionCount: 168 },
] as const;

export const FINAL_EXAM_CODES = FINAL_EXAMS.map(({ code }) => code);
export const FINAL_EXAM_SESSIONS_API = "/api/final-exams/sessions";
export const FINAL_EXAM_ACCESS_MESSAGE = "この期末テストを閲覧できるアカウントでログインしてください。";
export type FinalExamOrder = "original" | "random";

export function isFinalExamCode(code: string | undefined) {
  return FINAL_EXAMS.some((exam) => exam.code === code);
}

export function canAccessFinalExams(user: { email: string; role: { name: string } } | null) {
  return user?.role.name === "student" && /^(22|25)/.test(user.email);
}

export function isFinalExamSessionRequest(request: Request) {
  const { pathname } = new URL(request.url);
  return pathname === FINAL_EXAM_SESSIONS_API || pathname.startsWith(FINAL_EXAM_SESSIONS_API + "/");
}

export function practiceSectionHref(examCode: string) {
  return isFinalExamCode(examCode) ? "/final-exams" : "/practice";
}
