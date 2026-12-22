import { PLANTILLA_ESTADO_CONFIG } from "@/config/plantilla-estado.config";
import type { PlantillaEstado } from "@/models";
import { cn } from "@/utilities/tailwind.utility";

export function PlantillaEstadoBadge({ estado }: { estado: PlantillaEstado }) {
  return <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium", PLANTILLA_ESTADO_CONFIG[estado].className)}>{estado}</span>;
}
