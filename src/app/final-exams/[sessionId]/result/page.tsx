import PracticeResultPage from "@/app/practice/[sessionId]/result/page";
import { requireAlgorithmFinalStudent } from "../../access";

export default async function FinalExamPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  await requireAlgorithmFinalStudent("/final-exams/" + sessionId + "/result");
  return <PracticeResultPage />;
}
