import { PlantillaView } from "@/features/plantillas/plantilla-view";

export default async function PlantillaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return <PlantillaView id={id} />;
}
