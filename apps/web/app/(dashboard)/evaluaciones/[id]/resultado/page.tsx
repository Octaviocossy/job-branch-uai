import { ResultadoView } from "@/features/evaluaciones/resultado-view";

export default async function ResultadoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return <ResultadoView id={id} />;
}
