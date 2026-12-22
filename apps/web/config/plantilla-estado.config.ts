import type { PlantillaEstado } from "@/models";

/** In the order the bank lists them. */
export const PLANTILLA_ESTADO_CONFIG: Record<PlantillaEstado, { orden: number; className: string }> = {
  Activa: { orden: 0, className: "border-emerald-400/20 bg-emerald-400/10 text-emerald-500" },
  Borrador: { orden: 1, className: "border-amber-400/20 bg-amber-400/10 text-amber-500" },
  Archivada: { orden: 2, className: "border-border bg-secondary text-muted-foreground" },
};
