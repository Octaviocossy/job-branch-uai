"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { usePermissions } from "@/hooks/use-permissions";
import { useResultadoEvaluacion } from "@/hooks/use-resultado-evaluacion";
import { EResult, type ResultadoEvaluacion, type ResultadoTecnologia } from "@/models";
import { diaLocal, formatearDia } from "@/utilities/date.utility";
import { cn } from "@/utilities/tailwind.utility";

export function ResultadoView({ id }: { id: string }) {
  const { data: result } = useResultadoEvaluacion(id);

  if (!result) {
    return <div className="p-6 text-sm text-muted-foreground">Cargando resultado…</div>;
  }

  if (result.type === EResult.ERROR) {
    return (
      <div className="space-y-2 p-6 text-sm">
        <p className="text-destructive">{result.value.getUserMessage()}</p>
        <Link href={`/evaluaciones/${id}`} className="underline">
          Volver a la evaluación
        </Link>
      </div>
    );
  }

  return <Informe resultado={result.value} />;
}

function Informe({ resultado: { evaluacion, tecnologias, impacto } }: { resultado: ResultadoEvaluacion }) {
  const { id, ramaId, plantilla, puesto, empresa, fechaVeredicto, puntajeObtenido, puntajeMaximo, aprobada } = evaluacion;
  const { canOpen } = usePermissions();
  const rama = `/branches/${ramaId}`;
  const brechas = tecnologias.filter((tecnologia) => !tecnologia.aprobada).length;

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <Link href={`/evaluaciones/${id}`} className="flex items-center gap-1.5 text-muted-foreground text-xs transition-colors hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" />
        Volver a la evaluación
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="wrap-break-word font-semibold text-foreground text-xl">Resultado de la evaluación</h1>
          <p className="wrap-break-word text-muted-foreground text-sm">
            {plantilla.titulo} v{plantilla.version} · {empresa} · {puesto}
            {fechaVeredicto && ` · corregida el ${formatearDia(diaLocal(new Date(fechaVeredicto)))}`}
          </p>
        </div>
        {canOpen(rama) && (
          <Button asChild variant="outline" size="sm">
            <Link href={rama}>Ver timeline de la rama</Link>
          </Button>
        )}
      </div>

      <dl className={cn("grid grid-cols-1 gap-3", impacto ? "sm:grid-cols-2 md:grid-cols-4" : "sm:grid-cols-3")}>
        <Tarjeta titulo="Puntaje final" detalle={`corte de aprobación: ${plantilla.puntajeAprobacion}`}>
          {puntajeObtenido} / {puntajeMaximo}
        </Tarjeta>
        <Tarjeta titulo="Veredicto">
          <span className={aprobada ? "text-primary" : "text-destructive"}>{aprobada ? "Aprobada" : "Desaprobada"}</span>
        </Tarjeta>
        <Tarjeta titulo="Tecnologías con brecha">{brechas}</Tarjeta>
        {impacto && (
          <Tarjeta titulo="Impacto en ROI" detalle={`perfil ${impacto.perfil}`}>
            {variacionDeRoi(impacto)}
          </Tarjeta>
        )}
      </dl>

      <section className="space-y-3 rounded-lg border border-border bg-card p-4 sm:p-5">
        <h2 className="font-semibold text-foreground text-sm">Desempeño por tecnología</h2>
        {tecnologias.length === 0 ? (
          <p className="text-muted-foreground text-sm">Las preguntas de este test no declaran tecnología: solo hay un puntaje global.</p>
        ) : (
          <ul className="space-y-3">
            {tecnologias.map((tecnologia) => (
              <Barra key={tecnologia.tecnologia} resultado={tecnologia} />
            ))}
          </ul>
        )}
      </section>

      {/* Only the Postulante gets an impact, and there is nothing to say of a test with no technology. */}
      {impacto && tecnologias.length > 0 && (
        <section className="space-y-3 rounded-lg border border-border bg-card p-4 sm:p-5">
          <h2 className="font-semibold text-foreground text-sm">Impacto en el análisis</h2>
          <ul className="space-y-1">
            {tecnologias.map(({ tecnologia, aprobada: alcanzada }) => (
              <li key={tecnologia} className="wrap-break-word text-foreground text-sm">
                {tecnologia}: {alcanzada ? "medida y aprobada" : "medida por debajo del corte"}
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground text-xs">En tu analítica cuenta la medición más reciente de cada tecnología, por encima de los rechazos y del feedback.</p>
          {canOpen("/analytics") && (
            <Button asChild variant="outline" size="sm">
              <Link href="/analytics">Ver heatmap completo</Link>
            </Button>
          )}
        </section>
      )}

      <p className="text-muted-foreground text-xs">El veredicto es inmutable. Una revisión requiere asignar una nueva evaluación.</p>
    </div>
  );
}

/** How much this evaluation moves the profile's ROI, in percentage points. */
function variacionDeRoi({ antes, despues }: NonNullable<ResultadoEvaluacion["impacto"]>): string {
  const puntos = (despues - antes) * 100;

  return puntos > 0 ? `+${puntos.toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%` : "Sin cambios";
}

/** One technology: its bar, percentage and points, and in words whether it reached the cut. */
function Barra({ resultado: { tecnologia, puntajeObtenido, puntajeMaximo, aprobada } }: { resultado: ResultadoTecnologia }) {
  // Rounded down, so that one short of the cut never reads as having reached it.
  const porcentaje = Math.floor((puntajeObtenido * 100) / puntajeMaximo);

  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 sm:grid-cols-[8rem_1fr_7rem_5rem]">
      <span className="wrap-break-word text-foreground text-sm">{tecnologia}</span>
      {/* On a phone the bar takes a line of its own, under the name and the outcome. */}
      <div aria-hidden="true" className="order-last col-span-2 h-2 overflow-hidden rounded-full bg-muted sm:order-none sm:col-span-1">
        <div className={cn("h-full rounded-full", aprobada ? "bg-primary" : "bg-destructive")} style={{ width: `${porcentaje}%` }} />
      </div>
      <span className="order-last col-span-2 font-mono text-muted-foreground text-xs sm:order-none sm:col-span-1 sm:text-right">
        {porcentaje}% · {puntajeObtenido}/{puntajeMaximo}
      </span>
      <span className={cn("text-right font-medium text-xs", aprobada ? "text-primary" : "text-destructive")}>{aprobada ? "Aprobada" : "Brecha"}</span>
    </li>
  );
}

function Tarjeta({ titulo, detalle, children }: { titulo: string; detalle?: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <dt className="text-muted-foreground text-xs">{titulo}</dt>
      <dd className="mt-1 font-semibold text-foreground text-lg">{children}</dd>
      {detalle && <dd className="text-muted-foreground text-xs">{detalle}</dd>}
    </div>
  );
}
