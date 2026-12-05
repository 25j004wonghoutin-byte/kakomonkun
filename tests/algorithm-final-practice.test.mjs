import "./helpers/register-title-tests.mjs";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

test("finals use a 21-question set and preserve the existing modes", async () => {
  const config = await import("../src/lib/practice-config.ts");
  assert.deepEqual(config.getPracticeQuestionCounts("algorithm_ii_final"), [21]);
  assert.deepEqual(config.getPracticeQuestionCounts("it_passport"), [30, 60, 100]);
  assert.deepEqual(config.getPracticeQuestionCounts("fe"), [30, 60]);
  assert.equal(config.getPracticeCompletionPoints(21), 0);
});

test("finals images are presented as answer-group scans without an IPA attribution", async () => {
  const { getQuestionPresentation } = await import("../src/lib/official-question.ts");
  assert.deepEqual(getQuestionPresentation({
    imagePath: "/practice/algorithm-final/s1-q04.webp",
    sourceYear: 2022,
    sourceSeason: "サンプル問題1",
    questionNo: 4,
  }), { displayMode: "course_scan", source: null });
});

test("original explanations are private and authored explanations do not request an image", async () => {
  const { getCourseExplanationFilename } = await import("../src/lib/algorithm-final-practice.ts");
  assert.equal(getCourseExplanationFilename("algorithm-ii-final-s2-q16"), "s2-q16.webp");
  assert.equal(getCourseExplanationFilename("algorithm-ii-final-s1-q04"), null);
  assert.equal(getCourseExplanationFilename("algorithm-ii-final-s1-q05"), null);
  assert.equal(getCourseExplanationFilename("../s2-q16"), null);
  assert.equal(getCourseExplanationFilename("algorithm-ii-final-s2-q17"), null);
  for (const set of [1, 2]) {
    for (let n = 1; n <= (set === 1 ? 5 : 16); n += 1) {
      const key = "s" + set + "-q" + String(n).padStart(2, "0");
      assert.equal(existsSync(new URL("../public/practice/algorithm-final/" + key + ".webp", import.meta.url)), false);
      assert.equal(readFileSync(new URL("../private/practice/algorithm-final/questions/" + key + ".webp", import.meta.url)).subarray(8, 12).toString(), "WEBP");
      const scan = getCourseExplanationFilename("algorithm-ii-final-" + key);
      if (scan) assert.equal(readFileSync(new URL("../private/practice/algorithm-final/" + scan, import.meta.url)).subarray(8, 12).toString(), "WEBP");
    }
  }
});

test("only students with an email beginning with 22 or 25 can view the algorithm final", async () => {
  const { canAccessAlgorithmFinal } = await import("../src/lib/algorithm-final-practice.ts");
  assert.equal(canAccessAlgorithmFinal({ email: "22student@example.com", role: { name: "student" } }), true);
  assert.equal(canAccessAlgorithmFinal({ email: "25student@example.com", role: { name: "student" } }), true);
  assert.equal(canAccessAlgorithmFinal({ email: "23student@example.com", role: { name: "student" } }), false);
  assert.equal(canAccessAlgorithmFinal({ email: "student25@example.com", role: { name: "student" } }), false);
  assert.equal(canAccessAlgorithmFinal({ email: "25teacher@example.com", role: { name: "teacher" } }), false);
  assert.equal(canAccessAlgorithmFinal(null), false);
});
