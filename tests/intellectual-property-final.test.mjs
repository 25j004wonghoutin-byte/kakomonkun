import "./helpers/register-title-tests.mjs";
import assert from "node:assert/strict";
import test from "node:test";

test("intellectual property uses all 168 questions and stays in final exams", async () => {
  const { FINAL_EXAMS, isFinalExamCode, practiceSectionHref } = await import("../src/lib/final-exam-practice.ts");
  const { getPracticeQuestionCounts, getPracticeCompletionPoints } = await import("../src/lib/practice-config.ts");
  assert.equal(FINAL_EXAMS.find((exam) => exam.code === "intellectual_property_final")?.questionCount, 168);
  assert.equal(isFinalExamCode("intellectual_property_final"), true);
  assert.equal(isFinalExamCode("algorithm_ii_final"), true);
  assert.equal(isFinalExamCode("fe"), false);
  assert.equal(practiceSectionHref("intellectual_property_final"), "/final-exams");
  assert.deepEqual(getPracticeQuestionCounts("intellectual_property_final"), [168]);
  assert.equal(getPracticeCompletionPoints(168), 0);
});
