import { VacanteDetailView } from "@/features/publicaciones/vacante-detail-view";

export default async function VacantePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return <VacanteDetailView id={id} />;
}
