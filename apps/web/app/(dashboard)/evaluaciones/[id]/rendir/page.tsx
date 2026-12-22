import { RendirEvaluacionView } from "@/features/evaluaciones/rendir-evaluacion-view";

export default async function RendirEvaluacionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return <RendirEvaluacionView id={id} />;
}
