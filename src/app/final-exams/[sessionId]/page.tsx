import PracticeSessionPage from "@/app/practice/[sessionId]/page";
import { requireFinalExamStudent } from "../access";

export default async function FinalExamPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  await requireFinalExamStudent("/final-exams/" + sessionId);
  return <PracticeSessionPage />;
}
