import { EditarVacanteView } from "@/features/publicaciones/editar-vacante-view";

export default async function EditarVacantePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return <EditarVacanteView id={id} />;
}
