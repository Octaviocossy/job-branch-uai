import { type EvaluacionEstado, evaluacionEstadoSchema } from "@repo/models";
import { describe, expect, it } from "vitest";
import { TransicionEvaluacionInvalidaError } from "./errors/evaluaciones.errors";
import { estadoDe } from "./estado-evaluacion";

const TRANSICIONES = ["iniciar", "responder", "entregar", "corregirAutomaticamente", "enviarARevision", "calificar", "emitirVeredicto", "vencer", "archivar"] as const;

type Transicion = (typeof TRANSICIONES)[number];

/** The whole lifecycle (fig. 14.4): what each state takes and where it leads. Anything not listed is refused. */
const CICLO: Record<EvaluacionEstado, { inconclusa: boolean; admite: Partial<Record<Transicion, EvaluacionEstado>> }> = {
  Asignada: { inconclusa: true, admite: { iniciar: "EnCurso", vencer: "Vencida", archivar: "Archivada" } },
  EnCurso: { inconclusa: true, admite: { responder: "EnCurso", entregar: "Entregada", archivar: "Archivada" } },
  Entregada: { inconclusa: true, admite: { corregirAutomaticamente: "CorreccionAutomatica", archivar: "Archivada" } },
  CorreccionAutomatica: { inconclusa: true, admite: { enviarARevision: "PendienteRevision", emitirVeredicto: "Corregida", archivar: "Archivada" } },
  PendienteRevision: { inconclusa: true, admite: { calificar: "PendienteRevision", emitirVeredicto: "Corregida", archivar: "Archivada" } },
  Corregida: { inconclusa: false, admite: { archivar: "Archivada" } },
  Vencida: { inconclusa: false, admite: { archivar: "Archivada" } },
  Archivada: { inconclusa: false, admite: {} },
};

const ESTADOS = evaluacionEstadoSchema.options;

describe("estadoDe", () => {
  it.each(ESTADOS)("rebuilds %s and says whether it is unfinished", (nombre) => {
    const estado = estadoDe(nombre);

    expect([estado.nombre, estado.inconclusa]).toEqual([nombre, CICLO[nombre].inconclusa]);
  });
});

describe.each(ESTADOS)("%s", (nombre) => {
  it.each(TRANSICIONES)("answers %s as the lifecycle says", (transicion) => {
    const destino = CICLO[nombre].admite[transicion];

    if (destino === undefined) {
      expect(() => estadoDe(nombre)[transicion]()).toThrow(TransicionEvaluacionInvalidaError);
    } else {
      expect(estadoDe(nombre)[transicion]().nombre).toBe(destino);
    }
  });
});
