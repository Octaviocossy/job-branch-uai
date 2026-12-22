import type { VacanteEstado } from "@/models";

/** In the order the publications are listed. */
export const VACANTE_ESTADO_CONFIG: Record<VacanteEstado, { orden: number; className: string }> = {
  Publicada: { orden: 0, className: "border-emerald-400/20 bg-emerald-400/10 text-emerald-500" },
  Pausada: { orden: 1, className: "border-amber-400/20 bg-amber-400/10 text-amber-500" },
  Borrador: { orden: 2, className: "border-border bg-secondary text-muted-foreground" },
  Vencida: { orden: 3, className: "border-red-400/20 bg-red-400/10 text-red-400" },
  Cerrada: { orden: 4, className: "border-border bg-secondary text-muted-foreground" },
};

export const VACANTE_ESTADOS = (Object.keys(VACANTE_ESTADO_CONFIG) as VacanteEstado[]).sort((a, b) => VACANTE_ESTADO_CONFIG[a].orden - VACANTE_ESTADO_CONFIG[b].orden);
