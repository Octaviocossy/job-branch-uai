"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { TecnologiaChip } from "@/components/tecnologia-chip";
import { Button } from "@/components/ui/button";
import { useEvaluacion } from "@/hooks/use-evaluacion";
import { useIniciarEvaluacion } from "@/hooks/use-iniciar-evaluacion";
import { usePermissions } from "@/hooks/use-permissions";
import { EResult, type Evaluacion } from "@/models";
import { formatearFechaHora } from "@/utilities/date.utility";
import { EvaluacionEstadoBadge } from "./evaluacion-estado-badge";

export function EvaluacionView({ id }: { id: string }) {
  const { data: result } = useEvaluacion(id);

  if (!result) {
    return <div className="p-6 text-sm text-muted-foreground">Cargando evaluación…</div>;
  }

  if (result.type === EResult.ERROR) {
    return <div className="p-6 text-sm text-destructive">{result.value.getUserMessage()}</div>;
  }

  return <Detalle evaluacion={result.value} />;
}

function Detalle({ evaluacion }: { evaluacion: Evaluacion }) {
  const { ramaId, plantilla, puesto, empresa, postulante, estado, fechaLimite, fechaVeredicto, puedeCorregir } = evaluacion;
  const { canOpen } = usePermissions();
  const rama = `/branches/${ramaId}`;

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <Link href="/evaluaciones" className="flex items-center gap-1.5 text-muted-foreground text-xs transition-colors hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" />
        Volver a Evaluaciones
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="wrap-break-word font-semibold text-foreground text-xl">
            {plantilla.titulo} <span className="font-mono text-muted-foreground text-sm">v{plantilla.version}</span>
          </h1>
          <p className="wrap-break-word text-muted-foreground text-sm">
            {puesto} · {puedeCorregir ? postulante : empresa}
          </p>
        </div>
        <EvaluacionEstadoBadge estado={estado} />
      </div>

      <div className="space-y-4 rounded-lg border border-border bg-card p-4 sm:p-5">
        {estado === "Archivada" && fechaVeredicto === null && (
          <p className="text-muted-foreground text-sm">Se archivó sin veredicto al cerrarse el proceso. No cuenta en ninguna métrica.</p>
        )}

        {estado === "Vencida" && (
          <p className="text-muted-foreground text-sm">
            Venció el {formatearFechaHora(new Date(fechaLimite))} sin que se iniciara. No cuenta en ninguna métrica.
            {puedeCorregir && " Si hace falta, podés asignar una nueva desde la rama."}
          </p>
        )}

        <Resultado evaluacion={evaluacion} />

        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Dato label="Fecha límite" valor={formatearFechaHora(new Date(fechaLimite))} />
          <Dato label="Duración" valor={`${plantilla.duracionMinutos} min`} />
          <Dato label="Preguntas" valor={String(plantilla.cantidadPreguntas)} />
        </dl>

        <div className="flex flex-wrap gap-1">
          {plantilla.tecnologias.map((tecnologia) => (
            <TecnologiaChip key={tecnologia}>{tecnologia}</TecnologiaChip>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {puedeCorregir ? <Corregir evaluacion={evaluacion} /> : <Rendir evaluacion={evaluacion} />}
          <VerResultado evaluacion={evaluacion} />
          {canOpen(rama) && (
            <Button asChild variant="outline" size="sm">
              <Link href={rama}>Ver rama</Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/** The verdict, which both parties read, or the wait for it. */
function Resultado({ evaluacion }: { evaluacion: Evaluacion }) {
  const { estado, aprobada, puntajeObtenido, puntajeMaximo, puedeCorregir } = evaluacion;

  if (aprobada !== null) {
    return (
      <p className="text-foreground text-sm">
        <span className={aprobada ? "font-semibold text-primary" : "font-semibold text-destructive"}>{aprobada ? "Aprobada" : "Desaprobada"}</span> · {puntajeObtenido} de{" "}
        {puntajeMaximo} puntos
      </p>
    );
  }

  if (estado === "PendienteRevision" && !puedeCorregir) {
    return <p className="text-muted-foreground text-sm">Entregada. Falta que el recruiter corrija los ítems de código.</p>;
  }

  return null;
}

/** Either party's way into the result by technology, once there is a verdict, archived afterwards or not. */
function VerResultado({ evaluacion: { id, fechaVeredicto } }: { evaluacion: Evaluacion }) {
  const { canDo } = usePermissions();

  if (fechaVeredicto === null || !canDo("viewResultado")) {
    return null;
  }

  return (
    <Button asChild size="sm">
      <Link href={`/evaluaciones/${id}/resultado`}>Ver resultado</Link>
    </Button>
  );
}

/** The responsible Recruiter's way into the correction: to score it, or to read what was scored. */
function Corregir({ evaluacion }: { evaluacion: Evaluacion }) {
  const { id, estado, fechaVeredicto } = evaluacion;
  const { canDo } = usePermissions();
  const pendiente = estado === "PendienteRevision";

  if ((!pendiente && fechaVeredicto === null) || !canDo("viewCorreccion")) {
    return null;
  }

  return (
    <Button asChild size="sm" variant={pendiente ? "default" : "outline"}>
      <Link href={`/evaluaciones/${id}/correccion`}>{pendiente ? "Corregir" : "Ver corrección"}</Link>
    </Button>
  );
}

/** The Postulante's way into the attempt: starting it, or going back to the one in progress. */
function Rendir({ evaluacion }: { evaluacion: Evaluacion }) {
  const { id, estado, plantilla, fechaLimite } = evaluacion;
  const { canDo } = usePermissions();
  const router = useRouter();
  const iniciar = useIniciarEvaluacion(id);
  const [confirmando, setConfirmando] = useState(false);
  const rendir = `/evaluaciones/${id}/rendir`;

  if (estado === "EnCurso" && canDo("takeEvaluacion")) {
    return (
      <Button asChild size="sm">
        <Link href={rendir}>Continuar</Link>
      </Button>
    );
  }

  if (estado !== "Asignada" || !canDo("startEvaluacion")) {
    return null;
  }

  const limite = new Date(fechaLimite);
  const recortado = limite.getTime() - Date.now() < plantilla.duracionMinutos * 60_000;
  const hora = limite.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const error = iniciar.data?.type === EResult.ERROR ? iniciar.data.value.getUserMessage() : null;

  return (
    <>
      <Button type="button" size="sm" onClick={() => setConfirmando(true)}>
        Comenzar
      </Button>
      {confirmando && (
        <ConfirmDialog
          title="Comenzar evaluación"
          description={`Tenés ${plantilla.duracionMinutos} minutos y un solo intento. El tiempo sigue corriendo aunque cierres la página.${recortado ? ` La fecha límite llega antes: vas a tener hasta las ${hora}.` : ""}`}
          confirmLabel="Comenzar"
          pending={iniciar.isPending}
          error={error}
          onConfirm={() =>
            iniciar.mutate(undefined, {
              onSuccess: (result) => {
                if (result.type === EResult.SUCCESS) {
                  router.push(rendir);
                }
              },
            })
          }
          onClose={() => {
            setConfirmando(false);
            iniciar.reset();
          }}
        />
      )}
    </>
  );
}

function Dato({ label, valor }: { label: string; valor: string }) {
  return (
    <div>
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="text-foreground text-sm">{valor}</dd>
    </div>
  );
}
