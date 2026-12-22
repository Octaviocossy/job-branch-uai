import type { EvaluacionEstado } from "@/models";

const EN_CORRECCION = "border-purple-400/20 bg-purple-400/10 text-purple-400";

export const EVALUACION_ESTADO_CONFIG: Record<EvaluacionEstado, { label: string; className: string }> = {
  Asignada: { label: "Asignada", className: "border-amber-400/20 bg-amber-400/10 text-amber-500" },
  EnCurso: { label: "En curso", className: "border-blue-400/20 bg-blue-400/10 text-blue-400" },
  Entregada: { label: "Entregada", className: EN_CORRECCION },
  CorreccionAutomatica: { label: "En corrección", className: EN_CORRECCION },
  PendienteRevision: { label: "Pendiente de revisión", className: EN_CORRECCION },
  Corregida: { label: "Corregida", className: "border-emerald-400/20 bg-emerald-400/10 text-emerald-500" },
  Vencida: { label: "Vencida", className: "border-destructive/20 bg-destructive/10 text-destructive" },
  Archivada: { label: "Archivada", className: "border-border bg-secondary text-muted-foreground" },
};
