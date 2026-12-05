import { readFile } from "node:fs/promises";
import path from "node:path";
import { ALGORITHM_FINAL_EXAM_CODE, getCourseExplanationFilename } from "@/lib/algorithm-final-practice";
import { getCurrentUser } from "@/lib/auth";
import { notFound, unauthorized } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export async function GET(_request: Request, context: { params: Promise<{ questionId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { questionId } = await context.params;
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(questionId)) return notFound();

  const answer = await prisma.practiceAnswer.findFirst({
    where: {
      questionId,
      session: { userId: user.id, exam: { code: ALGORITHM_FINAL_EXAM_CODE } },
      question: { status: "published", deletedAt: null },
    },
    select: { question: { select: { sourceKey: true } } },
  });
  const name = answer && getCourseExplanationFilename(answer.question.sourceKey);
  if (!name) return notFound();

  const file = await readFile(path.join(process.cwd(), "private", "practice", "algorithm-final", name));
  return new Response(new Uint8Array(file), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store" },
  });
}
