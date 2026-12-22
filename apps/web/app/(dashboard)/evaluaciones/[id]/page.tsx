import { EvaluacionView } from "@/features/evaluaciones/evaluacion-view";

export default async function EvaluacionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return <EvaluacionView id={id} />;
}
