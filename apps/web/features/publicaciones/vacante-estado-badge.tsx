import { VACANTE_ESTADO_CONFIG } from "@/config/vacante-estado.config";
import type { VacanteEstado } from "@/models";
import { cn } from "@/utilities/tailwind.utility";

export function VacanteEstadoBadge({ estado }: { estado: VacanteEstado }) {
  return <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium", VACANTE_ESTADO_CONFIG[estado].className)}>{estado}</span>;
}
