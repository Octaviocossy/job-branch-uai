import { EVALUACION_ESTADO_CONFIG } from "@/config/evaluacion-estado.config";
import type { EvaluacionEstado } from "@/models";
import { cn } from "@/utilities/tailwind.utility";

export function EvaluacionEstadoBadge({ estado }: { estado: EvaluacionEstado }) {
  const { label, className } = EVALUACION_ESTADO_CONFIG[estado];

  return <span className={cn("shrink-0 rounded-full border px-2 py-0.5 font-medium text-[11px]", className)}>{label}</span>;
}
