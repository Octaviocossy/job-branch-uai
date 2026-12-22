"use client";

import { ClipboardCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useEvaluaciones } from "@/hooks/use-evaluaciones";
import { usePermissions } from "@/hooks/use-permissions";
import { type Application, EResult, TERMINAL_STATUSES } from "@/models";
import { formatearFechaHora } from "@/utilities/date.utility";
import { AsignarEvaluacionDialog } from "./asignar-evaluacion-dialog";
import { EvaluacionEstadoBadge } from "./evaluacion-estado-badge";

/** The evaluations of a published branch, and the way for its responsible Recruiter to assign one while it is open. */
export function EvaluacionesCard({ app }: { app: Application }) {
  const { data: result } = useEvaluaciones(app.id);
  const { canDo } = usePermissions();
  const [asignando, setAsignando] = useState(false);
  const abierta = !app.archived && !TERMINAL_STATUSES.includes(app.status);
  const puedeAsignar = app.responsable !== null && app.puedeGestionar && abierta && canDo("assignEvaluacion");

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4">
      <h3 className="font-semibold text-[11px] text-muted-foreground uppercase tracking-widest">Evaluaciones técnicas</h3>

      {result?.type === EResult.ERROR && (
        <p role="alert" className="text-destructive text-xs">
          {result.value.getUserMessage()}
        </p>
      )}

      {result?.type === EResult.SUCCESS &&
        (result.value.length === 0 ? (
          <p className="text-muted-foreground text-xs">Esta rama no tiene evaluaciones.</p>
        ) : (
          <ul aria-label="Evaluaciones de la rama" className="space-y-3">
            {result.value.map(({ id, plantilla, estado, fechaLimite }) => (
              <li key={id} className="space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/evaluaciones/${id}`} className="wrap-break-word min-w-0 font-medium text-foreground text-sm hover:underline">
                    {plantilla.titulo} v{plantilla.version}
                  </Link>
                  <EvaluacionEstadoBadge estado={estado} />
                </div>
                <p className="text-muted-foreground text-xs">Fecha límite: {formatearFechaHora(new Date(fechaLimite))}</p>
              </li>
            ))}
          </ul>
        ))}

      {puedeAsignar && (
        <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => setAsignando(true)}>
          <ClipboardCheck className="h-3.5 w-3.5" />
          Asignar evaluación técnica
        </Button>
      )}

      {asignando && <AsignarEvaluacionDialog app={app} onClose={() => setAsignando(false)} />}
    </div>
  );
}
