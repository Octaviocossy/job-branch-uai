"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCalificarRespuesta } from "@/hooks/use-calificar-respuesta";
import { calificarRespuestaSchema, EResult, type ItemCorreccion as Item } from "@/models";
import { formatearFechaHora } from "@/utilities/date.utility";
import { cn } from "@/utilities/tailwind.utility";

/** What the Recruiter has typed for an item and may not be saved yet. */
export interface Borrador {
  puntaje: string;
  observaciones: string;
}

export const borradorDe = ({ correccion }: Item): Borrador => ({
  puntaje: correccion ? String(correccion.puntaje) : "",
  observaciones: correccion?.observaciones ?? "",
});

/** Whether the draft says something other than what is saved. */
export function hayCambios(item: Item, borrador: Borrador): boolean {
  const guardado = borradorDe(item);

  return borrador.puntaje.trim() !== guardado.puntaje || borrador.observaciones.trim() !== guardado.observaciones;
}

interface ItemCorreccionProps {
  evaluacionId: string;
  item: Item;
  numero: number;
  borrador: Borrador;
  soloLectura: boolean;
  onCambio: (borrador: Borrador) => void;
}

/** One code item: what was asked, what was answered, its rubric and the score given to it. */
export function ItemCorreccion({ evaluacionId, item, numero, borrador, soloLectura, onCambio }: ItemCorreccionProps) {
  const { respuestaId, enunciado, tecnologia, lenguaje, rubrica, contenido, puntajeMaximo, correccion } = item;
  const calificar = useCalificarRespuesta(evaluacionId, respuestaId);
  const [invalido, setInvalido] = useState<string | null>(null);
  const error = invalido ?? (calificar.data?.type === EResult.ERROR ? calificar.data.value.getUserMessage() : null);
  const puntajeId = `puntaje-${respuestaId}`;
  const observacionesId = `observaciones-${respuestaId}`;

  const cambiar = (cambio: Partial<Borrador>) => {
    setInvalido(null);
    // A save still on its way keeps its state, so that its answer is not lost.
    if (!calificar.isPending) {
      calificar.reset();
    }
    onCambio({ ...borrador, ...cambio });
  };

  const guardar = () => {
    // An empty box is not a zero.
    const validado = calificarRespuestaSchema.safeParse({ puntaje: borrador.puntaje.trim() === "" ? Number.NaN : Number(borrador.puntaje), observaciones: borrador.observaciones });

    if (!validado.success) {
      const delPuntaje = validado.error.issues.some((issue) => issue.path[0] === "puntaje");
      setInvalido(delPuntaje ? `El puntaje tiene que ser un número entero entre 0 y ${puntajeMaximo}` : (validado.error.issues[0]?.message ?? null));
      return;
    }

    setInvalido(null);
    calificar.mutate(validado.data);
  };

  return (
    <section aria-label={`Ítem ${numero}`} className="space-y-3 rounded-lg border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
          {[`Ítem ${numero}`, lenguaje, tecnologia, `${puntajeMaximo} pts`].filter(Boolean).join(" · ")}
        </h2>
        <span
          className={cn("shrink-0 rounded-full border px-2 py-0.5 font-medium text-[11px]", correccion ? "border-primary/40 text-primary" : "border-border text-muted-foreground")}
        >
          {correccion ? "Corregido" : "Pendiente"}
        </span>
      </div>

      <p className="wrap-break-word whitespace-pre-wrap text-foreground text-sm">{enunciado}</p>

      <div className="space-y-1">
        <p className="text-muted-foreground text-xs">Respuesta</p>
        <pre className="wrap-break-word max-h-96 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-3 font-mono text-xs">{contenido}</pre>
      </div>

      <div className="space-y-1">
        <p className="text-muted-foreground text-xs">Rúbrica</p>
        <p className="wrap-break-word whitespace-pre-wrap text-foreground text-sm">{rubrica}</p>
      </div>

      {soloLectura ? (
        correccion && (
          <dl className="space-y-2 text-sm">
            <div>
              <dt className="text-muted-foreground text-xs">Puntaje asignado</dt>
              <dd className="text-foreground">
                {correccion.puntaje} / {puntajeMaximo}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Observaciones</dt>
              <dd className="wrap-break-word whitespace-pre-wrap text-foreground">{correccion.observaciones}</dd>
            </div>
          </dl>
        )
      ) : (
        <>
          <div className="space-y-1">
            <Label htmlFor={puntajeId}>Puntaje asignado</Label>
            <div className="flex items-center gap-2">
              <Input
                id={puntajeId}
                type="number"
                inputMode="numeric"
                min={0}
                max={puntajeMaximo}
                step={1}
                value={borrador.puntaje}
                onChange={(event) => cambiar({ puntaje: event.target.value })}
                className="w-24"
              />
              <span className="text-muted-foreground text-sm">/ {puntajeMaximo}</span>
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor={observacionesId}>Observaciones</Label>
            <Textarea id={observacionesId} rows={3} maxLength={5000} value={borrador.observaciones} onChange={(event) => cambiar({ observaciones: event.target.value })} />
          </div>
        </>
      )}

      {correccion && (
        <p className="text-muted-foreground text-xs">
          Corregido por {correccion.evaluador} el {formatearFechaHora(new Date(correccion.fecha))}
        </p>
      )}

      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}

      {!soloLectura && (
        <div className="flex justify-end">
          <Button type="button" variant="outline" size="sm" disabled={calificar.isPending} onClick={guardar}>
            Guardar borrador
          </Button>
        </div>
      )}
    </section>
  );
}
