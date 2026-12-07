import { getCurrentUser } from "@/lib/auth";
import { FINAL_EXAM_ACCESS_MESSAGE, INTELLECTUAL_PROPERTY_FINAL_CODE, canAccessFinalExams } from "@/lib/final-exam-practice";
import { forbidden, notFound, unauthorized } from "@/lib/http";
import { prisma } from "@/lib/prisma";

const filename = "知的財産概論_課題10-15_設問と正解.pdf";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  if (!canAccessFinalExams(user)) return forbidden(FINAL_EXAM_ACCESS_MESSAGE);

  const [material] = await prisma.$queryRaw<Array<{ pdf: Uint8Array }>>`
    SELECT pdf FROM final_exam_private.materials WHERE exam_code = ${INTELLECTUAL_PROPERTY_FINAL_CODE}
  `;
  if (!material) return notFound("PDFが見つかりませんでした。");

  return new Response(new Uint8Array(material.pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": "inline; filename=\"intellectual-property-final.pdf\"; filename*=UTF-8''" + encodeURIComponent(filename),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      Vary: "Cookie",
    },
  });
}
