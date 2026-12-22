"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { useCorreccion } from "@/hooks/use-correccion";
import { useEmitirVeredicto } from "@/hooks/use-emitir-veredicto";
import { usePermissions } from "@/hooks/use-permissions";
import { type Correccion, EResult } from "@/models";
import { EvaluacionEstadoBadge } from "./evaluacion-estado-badge";
import { type Borrador, borradorDe, hayCambios, ItemCorreccion } from "./item-correccion";

export function CorreccionView({ id }: { id: string }) {
  const { data: result } = useCorreccion(id);

  if (!result) {
    return <div className="p-6 text-sm text-muted-foreground">Cargando corrección…</div>;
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

  return <Corrigiendo correccion={result.value} />;
}

function Corrigiendo({ correccion }: { correccion: Correccion }) {
  const { evaluacion, automatico, puntajeParcial, items } = correccion;
  const { id, plantilla, puesto, postulante, estado, puntajeMaximo, aprobada, fechaVeredicto } = evaluacion;
  const { canDo } = usePermissions();
  const conVeredicto = fechaVeredicto !== null;
  const [borradores, setBorradores] = useState<Record<string, Borrador>>({});
  const [confirmando, setConfirmando] = useState(false);
  const emitir = useEmitirVeredicto(id);
  const error = emitir.data?.type === EResult.ERROR ? emitir.data.value.getUserMessage() : null;

  const pendientes = items.filter((item) => !item.correccion).length;
  const sinGuardar = items.some((item) => {
    const borrador = borradores[item.respuestaId];

    return borrador !== undefined && hayCambios(item, borrador);
  });
  const aprueba = puntajeParcial >= plantilla.puntajeAprobacion;

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <Link href={`/evaluaciones/${id}`} className="flex items-center gap-1.5 text-muted-foreground text-xs transition-colors hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" />
        Volver a la evaluación
      </Link>

      <div className="min-w-0">
        <h1 className="wrap-break-word font-semibold text-foreground text-xl">Corrección — {postulante}</h1>
        <p className="wrap-break-word text-muted-foreground text-sm">
          {plantilla.titulo} v{plantilla.version} · {puesto}
        </p>
      </div>

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Tarjeta titulo="Opción múltiple y en blanco" detalle="corregido automáticamente">
          {automatico.obtenido} / {automatico.maximo}
        </Tarjeta>
        <Tarjeta titulo="Ítems de código" detalle={pendientes === 1 ? "1 pendiente de revisión" : `${pendientes} pendientes de revisión`}>
          {items.length}
        </Tarjeta>
        <Tarjeta titulo="Puntaje parcial" detalle={`sobre un corte de ${plantilla.puntajeAprobacion}`}>
          {puntajeParcial} / {puntajeMaximo}
        </Tarjeta>
        <Tarjeta titulo="Estado" detalle={aprobada === null ? "sin veredicto" : aprobada ? "Aprobada" : "Desaprobada"}>
          <EvaluacionEstadoBadge estado={estado} />
        </Tarjeta>
      </dl>

      {items.map((item, posicion) => (
        <ItemCorreccion
          key={item.respuestaId}
          evaluacionId={id}
          item={item}
          numero={posicion + 1}
          borrador={borradores[item.respuestaId] ?? borradorDe(item)}
          soloLectura={conVeredicto || !canDo("correctEvaluacion")}
          onCambio={(borrador) => setBorradores((actuales) => ({ ...actuales, [item.respuestaId]: borrador }))}
        />
      ))}

      {!conVeredicto && canDo("issueVeredicto") && (
        <div className="flex flex-wrap items-center justify-end gap-3">
          {(pendientes > 0 || sinGuardar) && (
            <p className="text-muted-foreground text-xs">{sinGuardar ? "Hay cambios sin guardar." : "Corregí todos los ítems para emitir el veredicto."}</p>
          )}
          <Button type="button" disabled={pendientes > 0 || sinGuardar} onClick={() => setConfirmando(true)}>
            Emitir veredicto
          </Button>
        </div>
      )}

      {confirmando && (
        <ConfirmDialog
          title="Emitir veredicto"
          description={`El veredicto es inmutable: después no se puede corregir nada. ${aprueba ? "Aprueba" : "No aprueba"} con ${puntajeParcial} de ${puntajeMaximo} puntos.`}
          confirmLabel="Emitir veredicto"
          pending={emitir.isPending}
          error={error}
          onConfirm={() =>
            emitir.mutate(undefined, {
              onSuccess: (result) => {
                if (result.type === EResult.SUCCESS) {
                  setConfirmando(false);
                }
              },
            })
          }
          onClose={() => {
            setConfirmando(false);
            emitir.reset();
          }}
        />
      )}
    </div>
  );
}

function Tarjeta({ titulo, detalle, children }: { titulo: string; detalle: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <dt className="text-muted-foreground text-xs">{titulo}</dt>
      <dd className="mt-1 font-semibold text-foreground text-lg">{children}</dd>
      <dd className="text-muted-foreground text-xs">{detalle}</dd>
    </div>
  );
}
