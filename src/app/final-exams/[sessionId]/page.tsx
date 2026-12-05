import PracticeSessionPage from "@/app/practice/[sessionId]/page";
import { requireAlgorithmFinalStudent } from "../access";

export default async function FinalExamPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  await requireAlgorithmFinalStudent("/final-exams/" + sessionId);
  return <PracticeSessionPage />;
}
