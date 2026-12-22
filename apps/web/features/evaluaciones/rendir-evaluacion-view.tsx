"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { useCuentaRegresiva } from "@/hooks/use-cuenta-regresiva";
import { useEntregarEvaluacion } from "@/hooks/use-entregar-evaluacion";
import { useIntento } from "@/hooks/use-intento";
import { EResult, type Intento } from "@/models";
import { invalidateBranchDependentQueries } from "@/query/branch-dependent-keys";
import { cn } from "@/utilities/tailwind.utility";
import { type EstadoGuardado, esIntentoCerrado, PreguntaIntento, type PreguntaIntentoHandle } from "./pregunta-intento";

/** With this little time left, what is still waiting to be saved is sent at once. */
const ULTIMOS_SEGUNDOS = 2;

export function RendirEvaluacionView({ id }: { id: string }) {
  const { data: result } = useIntento(id);
  const salir = useSalir(id);
  const terminado = result?.type === EResult.ERROR && esIntentoCerrado(result.value.codigo);

  useEffect(() => {
    if (terminado) {
      salir();
    }
  }, [terminado, salir]);

  if (!result || terminado) {
    return <div className="p-6 text-sm text-muted-foreground">Cargando evaluación…</div>;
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

  return <Rendicion intento={result.value} onSalir={salir} />;
}

/** Leaves for the evaluation's detail, once, reading again what the end of an attempt changes. */
function useSalir(id: string) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const salio = useRef(false);
  const montado = useRef(true);

  useEffect(() => {
    montado.current = true;

    return () => {
      montado.current = false;
    };
  }, []);

  return useCallback(() => {
    if (salio.current) return;

    salio.current = true;
    invalidateBranchDependentQueries(queryClient);

    // A save sent while leaving the screen must not pull back whoever already left.
    if (montado.current) {
      router.replace(`/evaluaciones/${id}`);
    }
  }, [id, router, queryClient]);
}

const estaRespondida = (respuesta: string | null | undefined) => (respuesta ?? "").trim() !== "";

function reloj(segundos: number): string {
  const horas = Math.floor(segundos / 3600);
  const minutos = String(Math.floor((segundos % 3600) / 60)).padStart(2, "0");
  const resto = `${minutos}:${String(segundos % 60).padStart(2, "0")}`;

  return horas > 0 ? `${horas}:${resto}` : resto;
}

function Rendicion({ intento, onSalir }: { intento: Intento; onSalir: () => void }) {
  const { evaluacionId, titulo, version, empresa, puesto, preguntas } = intento;
  const [indice, setIndice] = useState(0);
  const [respuestas, setRespuestas] = useState<Record<string, string | null>>(() => Object.fromEntries(preguntas.map((pregunta) => [pregunta.id, pregunta.respuesta])));
  const [estados, setEstados] = useState<Record<string, EstadoGuardado>>({});
  const [guardadoEn, setGuardadoEn] = useState<number | null>(null);
  const [segundos, setSegundos] = useState(intento.segundosRestantes);
  const [confirmando, setConfirmando] = useState(false);
  const [entregando, setEntregando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const restante = useCuentaRegresiva(segundos);
  const entregar = useEntregarEvaluacion(evaluacionId);
  const handles = useRef(new Map<string, PreguntaIntentoHandle>());

  const guardarPendientes = useCallback(async () => (await Promise.all([...handles.current.values()].map((handle) => handle.guardarPendiente()))).every(Boolean), []);

  const porTerminar = restante <= ULTIMOS_SEGUNDOS;

  useEffect(() => {
    if (porTerminar) {
      guardarPendientes();
    }
  }, [porTerminar, guardarPendientes]);

  // The server delivers on its own when the time is up; the browser only goes to show it.
  useEffect(() => {
    if (restante === 0) {
      onSalir();
    }
  }, [restante, onSalir]);

  const confirmarEntrega = async () => {
    setEntregando(true);
    setError(null);

    if (!(await guardarPendientes())) {
      setError("No se pudo guardar una respuesta. Volvé a intentar antes de entregar.");
      setEntregando(false);
      return;
    }

    const result = await entregar.mutateAsync();

    if (result.type === EResult.SUCCESS || esIntentoCerrado(result.value.codigo)) {
      onSalir();
      return;
    }

    setError(result.value.getUserMessage());
    setEntregando(false);
  };

  const respondidas = preguntas.filter((pregunta) => estaRespondida(respuestas[pregunta.id])).length;
  const enBlanco = preguntas.length - respondidas;
  const fallo = Object.values(estados).includes("error");
  const guardando = Object.values(estados).includes("guardando");

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="wrap-break-word font-semibold text-foreground text-xl">{titulo}</h1>
          <p className="wrap-break-word text-muted-foreground text-sm">
            {empresa} · {puesto} · v{version}
          </p>
        </div>
        <div className="text-right">
          <p className="text-muted-foreground text-xs">Tiempo restante</p>
          <p role="timer" className={cn("font-mono font-semibold text-2xl", restante <= 60 ? "text-destructive" : "text-foreground")}>
            {reloj(restante)}
          </p>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-muted-foreground text-xs">
          <p>
            Progreso — {respondidas} de {preguntas.length} respondidas
          </p>
          <div aria-live="polite">
            {fallo ? (
              <span className="flex items-center gap-2 text-destructive">
                No se pudo guardar
                <Button type="button" variant="outline" size="sm" onClick={() => guardarPendientes()}>
                  Reintentar
                </Button>
              </span>
            ) : guardando ? (
              "Guardando…"
            ) : (
              guardadoEn !== null && `Guardado hace ${Math.floor((performance.now() - guardadoEn) / 1000)} s`
            )}
          </div>
        </div>
        <progress
          value={respondidas}
          max={preguntas.length}
          aria-label="Preguntas respondidas"
          className="h-1.5 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary"
        />
      </div>

      <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
        {preguntas.map((pregunta, posicion) => (
          <PreguntaIntento
            key={pregunta.id}
            ref={(handle) => {
              if (!handle) return;

              handles.current.set(pregunta.id, handle);
              return () => {
                handles.current.delete(pregunta.id);
              };
            }}
            evaluacionId={evaluacionId}
            pregunta={pregunta}
            numero={posicion + 1}
            total={preguntas.length}
            activa={posicion === indice}
            respuesta={respuestas[pregunta.id] ?? null}
            onResponder={(contenido) => setRespuestas((actuales) => ({ ...actuales, [pregunta.id]: contenido }))}
            onEstado={(estado, guardada) => {
              setEstados((actuales) => ({ ...actuales, [pregunta.id]: estado }));

              if (guardada) {
                setGuardadoEn(performance.now());
                setSegundos(guardada.segundosRestantes);
              }
            }}
            onCerrado={onSalir}
          />
        ))}
      </div>

      <div className="flex justify-between gap-2">
        <Button type="button" variant="outline" disabled={indice === 0} onClick={() => setIndice(indice - 1)}>
          Anterior
        </Button>
        <Button type="button" variant="outline" disabled={indice === preguntas.length - 1} onClick={() => setIndice(indice + 1)}>
          Siguiente
        </Button>
      </div>

      <nav aria-label="Navegación" className="space-y-2">
        <p className="text-muted-foreground text-xs">Navegación</p>
        <div className="flex flex-wrap gap-1.5">
          {preguntas.map((pregunta, posicion) => {
            const respondida = estaRespondida(respuestas[pregunta.id]);

            return (
              <Button
                key={pregunta.id}
                type="button"
                variant={respondida ? "default" : "outline"}
                size="sm"
                aria-label={`Pregunta ${posicion + 1}, ${respondida ? "respondida" : "sin responder"}`}
                aria-current={posicion === indice ? "step" : undefined}
                className="w-9 px-0 aria-[current=step]:ring-2 aria-[current=step]:ring-ring"
                onClick={() => setIndice(posicion)}
              >
                {posicion + 1}
              </Button>
            );
          })}
        </div>
      </nav>

      <div className="flex justify-end">
        <Button type="button" onClick={() => setConfirmando(true)}>
          Entregar evaluación
        </Button>
      </div>

      {confirmando && (
        <ConfirmDialog
          title="Entregar evaluación"
          description={`${enBlanco === 0 ? "Respondiste todas las preguntas." : enBlanco === 1 ? "Queda 1 pregunta sin responder." : `Quedan ${enBlanco} preguntas sin responder.`} Una vez entregada no podés cambiar nada.`}
          confirmLabel="Entregar"
          pending={entregando}
          error={error}
          onConfirm={confirmarEntrega}
          onClose={() => {
            setConfirmando(false);
            setError(null);
          }}
        />
      )}
    </div>
  );
}
