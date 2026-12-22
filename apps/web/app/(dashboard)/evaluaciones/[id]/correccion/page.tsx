import { CorreccionView } from "@/features/evaluaciones/correccion-view";

export default async function CorreccionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return <CorreccionView id={id} />;
}
