export const ALGORITHM_FINAL_EXAM_CODE = "algorithm_ii_final";
export const ALGORITHM_FINAL_TITLE = "アルゴリズムⅡ 期末試験対策";
export const ALGORITHM_FINAL_QUESTION_COUNT = 21;
export const ALGORITHM_FINAL_ASSET_PATH = "/practice/algorithm-final/";
export const FINAL_EXAM_SESSIONS_API = "/api/final-exams/sessions";

export const ALGORITHM_FINAL_ACCESS_MESSAGE = "この期末テストを閲覧できるアカウントでログインしてください。";

export function canAccessAlgorithmFinal(user: { email: string; role: { name: string } } | null) {
  return user?.role.name === "student" && /^(22|25)/.test(user.email);
}

export function isFinalExamSessionRequest(request: Request) {
  const { pathname } = new URL(request.url);
  return pathname === FINAL_EXAM_SESSIONS_API || pathname.startsWith(`${FINAL_EXAM_SESSIONS_API}/`);
}

export function getCourseExplanationFilename(sourceKey: string): string | null {
  const match = /^algorithm-ii-final-(s1-q0[1-3]|s2-q(?:0[1-9]|1[0-6]))$/.exec(sourceKey);
  return match ? match[1] + ".webp" : null;
}

export function practiceSectionHref(examCode: string) {
  return examCode === ALGORITHM_FINAL_EXAM_CODE ? "/final-exams" : "/practice";
}
