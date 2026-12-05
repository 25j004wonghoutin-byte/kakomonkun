import { ALGORITHM_FINAL_EXAM_CODE, ALGORITHM_FINAL_QUESTION_COUNT } from "./algorithm-final-practice";

export const ALL_PRACTICE_CATEGORY_CODE = "all" as const;

export const CATEGORIZED_PRACTICE_EXAM_CODE = "fe" as const;

export const PRACTICE_CATEGORIES = [
  { code: "technology", label: "テクノロジ" },
  { code: "management", label: "マネジメント" },
  { code: "strategy", label: "ストラテジ" },
] as const;

export const PRACTICE_QUESTION_COUNTS = [30, 60, 100] as const;

export type PracticeCategoryCode =
  | typeof ALL_PRACTICE_CATEGORY_CODE
  | (typeof PRACTICE_CATEGORIES)[number]["code"];

type StandardPracticeQuestionCount = (typeof PRACTICE_QUESTION_COUNTS)[number];
export type PracticeQuestionCount = StandardPracticeQuestionCount | typeof ALGORITHM_FINAL_QUESTION_COUNT;

export const PRACTICE_COMPLETION_POINTS: Record<StandardPracticeQuestionCount, number> = {
  30: 5,
  60: 15,
  100: 25,
};

export function isPracticeCategoryCode(value: unknown): value is PracticeCategoryCode {
  return (
    value === ALL_PRACTICE_CATEGORY_CODE ||
    PRACTICE_CATEGORIES.some((category) => category.code === value)
  );
}

export function isPracticeQuestionCount(value: unknown): value is PracticeQuestionCount {
  return value === ALGORITHM_FINAL_QUESTION_COUNT || PRACTICE_QUESTION_COUNTS.some((count) => count === value);
}

export function getPracticeCompletionPoints(questionCount: number) {
  if (!isPracticeQuestionCount(questionCount) || questionCount === ALGORITHM_FINAL_QUESTION_COUNT) return 0;
  return PRACTICE_COMPLETION_POINTS[questionCount];
}

export function supportsPracticeCategorySelection(examCode: string) {
  return examCode === CATEGORIZED_PRACTICE_EXAM_CODE;
}

export function getPracticeQuestionCounts(examCode: string): readonly PracticeQuestionCount[] {
  if (examCode === ALGORITHM_FINAL_EXAM_CODE) return [ALGORITHM_FINAL_QUESTION_COUNT];
  if (examCode === "it_passport") return PRACTICE_QUESTION_COUNTS;
  return examCode === "fe" ? [30, 60] : [];
}
