"use client";

import { type Ref, useEffect, useImperativeHandle, useRef } from "react";
import { Textarea } from "@/components/ui/textarea";
import { useGuardarRespuesta } from "@/hooks/use-guardar-respuesta";
import { ApiError, type PreguntaIntento as Pregunta, type RespuestaGuardada } from "@/models";

export type EstadoGuardado = "guardando" | "guardado" | "error";

export interface PreguntaIntentoHandle {
  /** Sends what has not been saved yet, retrying a failed save. False when it could not be saved. */
  guardarPendiente: () => Promise<boolean>;
}

interface PreguntaIntentoProps {
  ref: Ref<PreguntaIntentoHandle>;
  evaluacionId: string;
  pregunta: Pregunta;
  numero: number;
  total: number;
  /** Every question stays mounted, so its pending save survives moving to another one. */
  activa: boolean;
  respuesta: string | null;
  onResponder: (contenido: string) => void;
  onEstado: (estado: EstadoGuardado, guardada?: RespuestaGuardada) => void;
  /** The server said the attempt is over. */
  onCerrado: () => void;
}

/** How long after the last key a code answer is saved. */
const ESPERA_MS = 1000;

/** What the server answers once the attempt is over, delivered by this request or by someone else. */
export const esIntentoCerrado = (codigo: string | undefined) => codigo === "INTENTO_CERRADO" || codigo === "TRANSICION_INVALIDA";

export function PreguntaIntento({ ref, evaluacionId, pregunta, numero, total, activa, respuesta, onResponder, onEstado, onCerrado }: PreguntaIntentoProps) {
  const { mutateAsync } = useGuardarRespuesta(evaluacionId, pregunta.id);
  const contenido = useRef("");
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ultimo = useRef<Promise<boolean>>(Promise.resolve(true));
  const fallo = useRef(false);

  const enviar = () => {
    cancelarEspera();
    onEstado("guardando");

    const envio: Promise<boolean> = mutateAsync(contenido.current).then(
      (guardada) => {
        // An older save that lands while a newer one waits says nothing about the question.
        if (ultimo.current === envio) {
          fallo.current = false;
          onEstado("guardado", guardada);
        }

        return true;
      },
      (error: unknown) => {
        if (error instanceof ApiError && esIntentoCerrado(error.codigo)) {
          onCerrado();
        } else if (ultimo.current === envio) {
          fallo.current = true;
          onEstado("error");
        }

        return false;
      },
    );
    ultimo.current = envio;
  };

  const cancelarEspera = () => {
    if (temporizador.current !== null) {
      clearTimeout(temporizador.current);
      temporizador.current = null;
    }
  };

  const enviarSiEspera = () => {
    if (temporizador.current !== null) {
      enviar();
    }
  };

  // Read by the effects, which must call the latest closure without running on every render.
  const alSalir = useRef(enviarSiEspera);
  alSalir.current = enviarSiEspera;

  useImperativeHandle(ref, () => ({
    guardarPendiente: () => {
      if (temporizador.current !== null || fallo.current) {
        enviar();
      }

      return ultimo.current;
    },
  }));

  useEffect(() => {
    if (!activa) {
      alSalir.current();
    }
  }, [activa]);

  useEffect(() => () => alSalir.current(), []);

  if (!activa) {
    return null;
  }

  const responder = (valor: string) => {
    contenido.current = valor;
    onResponder(valor);
    cancelarEspera();
  };

  const enunciadoId = `enunciado-${pregunta.id}`;
  const tipo = pregunta.tipo === "codigo" ? "Código" : "Opción múltiple";

  return (
    <div className="space-y-3">
      <p className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
        {[`Pregunta ${numero} de ${total}`, tipo, pregunta.tecnologia, `${pregunta.puntaje} pts`].filter(Boolean).join(" · ")}
      </p>
      <p id={enunciadoId} className="wrap-break-word whitespace-pre-wrap text-foreground text-sm">
        {pregunta.enunciado}
      </p>

      {pregunta.tipo === "opcion_multiple" ? (
        <div role="radiogroup" aria-labelledby={enunciadoId} className="space-y-2">
          {pregunta.opciones.map((opcion) => (
            <label key={opcion.id} className="flex cursor-pointer items-start gap-2.5 rounded-md border border-border px-3 py-2 text-sm has-checked:border-primary">
              <input
                type="radio"
                name={pregunta.id}
                checked={respuesta === opcion.id}
                onChange={() => {
                  responder(opcion.id);
                  enviar();
                }}
                className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
              />
              <span className="wrap-break-word min-w-0">{opcion.texto}</span>
            </label>
          ))}
        </div>
      ) : (
        <Textarea
          aria-label={`Tu código (${pregunta.lenguaje})`}
          aria-describedby={enunciadoId}
          value={respuesta ?? pregunta.plantillaCodigo ?? ""}
          onChange={(event) => {
            responder(event.target.value);
            temporizador.current = setTimeout(() => alSalir.current(), ESPERA_MS);
          }}
          onBlur={enviarSiEspera}
          rows={14}
          maxLength={50_000}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          className="font-mono"
        />
      )}
    </div>
  );
}
