"use client";

import Link from "next/link";
import { useEvaluaciones } from "@/hooks/use-evaluaciones";
import { EResult, type Evaluacion } from "@/models";
import { formatearFechaHora } from "@/utilities/date.utility";
import { EvaluacionEstadoBadge } from "./evaluacion-estado-badge";

/** Every evaluation of the caller's branches: those a Postulante was assigned, or a Recruiter answers for. */
export function EvaluacionesView() {
  const { data: result } = useEvaluaciones();

  if (!result) {
    return <div className="p-6 text-sm text-muted-foreground">Cargando evaluaciones…</div>;
  }

  if (result.type === EResult.ERROR) {
    return <div className="p-6 text-sm text-destructive">{result.value.getUserMessage()}</div>;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="font-semibold text-foreground text-xl">Evaluaciones</h1>
        <p className="mt-0.5 text-muted-foreground text-sm">Los tests técnicos de tus procesos</p>
      </div>

      {result.value.length === 0 ? (
        <p className="rounded-lg border border-border bg-card p-10 text-center text-muted-foreground text-sm">Todavía no hay evaluaciones.</p>
      ) : (
        <ul aria-label="Evaluaciones" className="divide-y divide-border rounded-lg border border-border bg-card">
          {result.value.map((evaluacion) => (
            <Fila key={evaluacion.id} evaluacion={evaluacion} />
          ))}
        </ul>
      )}
    </div>
  );
}

function Fila({ evaluacion }: { evaluacion: Evaluacion }) {
  const { id, plantilla, puesto, empresa, postulante, estado, fechaLimite, puedeCorregir } = evaluacion;

  return (
    <li className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
      <div className="min-w-0 flex-1 space-y-1">
        <Link href={`/evaluaciones/${id}`} className="wrap-break-word font-medium text-foreground hover:underline">
          {plantilla.titulo} <span className="font-mono text-muted-foreground text-xs">v{plantilla.version}</span>
        </Link>
        <p className="wrap-break-word text-muted-foreground text-xs">
          {puesto} · {puedeCorregir ? postulante : empresa}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-muted-foreground text-xs">Fecha límite: {formatearFechaHora(new Date(fechaLimite))}</span>
        <EvaluacionEstadoBadge estado={estado} />
      </div>
    </li>
  );
}
