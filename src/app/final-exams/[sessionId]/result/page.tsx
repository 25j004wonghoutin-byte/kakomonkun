import PracticeResultPage from "@/app/practice/[sessionId]/result/page";
import { requireFinalExamStudent } from "../../access";

export default async function FinalExamPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  await requireFinalExamStudent("/final-exams/" + sessionId + "/result");
  return <PracticeResultPage />;
}
