import { readFile } from "node:fs/promises";
import path from "node:path";
import { ALGORITHM_FINAL_ACCESS_MESSAGE, canAccessAlgorithmFinal } from "@/lib/algorithm-final-practice";
import { getCurrentUser } from "@/lib/auth";
import { forbidden, notFound, unauthorized } from "@/lib/http";

export async function GET(_request: Request, context: { params: Promise<{ filename: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  if (!canAccessAlgorithmFinal(user)) return forbidden(ALGORITHM_FINAL_ACCESS_MESSAGE);

  const { filename } = await context.params;
  if (!/^s(?:1-q0[1-5]|2-q(?:0[1-9]|1[0-6]))\.webp$/.test(filename)) return notFound();

  const file = await readFile(path.join(process.cwd(), "private", "practice", "algorithm-final", "questions", filename));
  return new Response(new Uint8Array(file), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store", Vary: "Cookie" },
  });
}
