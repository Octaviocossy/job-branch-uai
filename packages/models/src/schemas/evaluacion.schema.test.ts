import { describe, expect, it } from "vitest";
import { asignarEvaluacionSchema, evaluacionEstadoSchema, evaluacionesQuerySchema, evaluacionSchema } from "./evaluacion.schema";

const RAMA = "3f2504e0-4f89-41d3-9a0c-0305e82c3302";
const PLANTILLA = "3f2504e0-4f89-41d3-9a0c-0305e82c3303";

const evaluacion = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  ramaId: RAMA,
  plantilla: { titulo: "Frontend semi senior", version: "1.0", tecnologias: ["React"], duracionMinutos: 45, puntajeAprobacion: 60, cantidadPreguntas: 2 },
  puesto: "Backend Engineer",
  empresa: "Acme",
  postulante: "Ada Lovelace",
  estado: "Asignada",
  fechaAsignacion: "2026-12-22T12:00:00.000Z",
  fechaLimite: "2026-12-29T02:59:00.000Z",
  fechaInicio: null,
  fechaEntrega: null,
  fechaVeredicto: null,
  puntajeMaximo: 100,
  puntajeObtenido: null,
  aprobada: null,
  puedeCorregir: false,
};

describe("evaluacionEstadoSchema", () => {
  it("holds the eight states of the lifecycle", () => {
    expect(evaluacionEstadoSchema.options).toEqual(["Asignada", "EnCurso", "Entregada", "CorreccionAutomatica", "PendienteRevision", "Corregida", "Vencida", "Archivada"]);
  });
});

describe("evaluacionSchema", () => {
  it("parses an evaluation that has no verdict yet", () => {
    expect(evaluacionSchema.parse(evaluacion)).toEqual(evaluacion);
  });

  it("keeps of its template only what both parties may read", () => {
    const leida = evaluacionSchema.parse({ ...evaluacion, plantilla: { ...evaluacion.plantilla, preguntas: [{ rubrica: "secreta" }] } });

    expect(leida.plantilla).toEqual(evaluacion.plantilla);
  });

  it.each([
    ["ramaId", "rama-1"],
    ["estado", "Aprobada"],
    ["fechaLimite", "2026-12-29"],
    ["puntajeMaximo", 0],
    ["puntajeObtenido", -1],
    ["puesto", ""],
  ])("rejects a bad %s", (campo, valor) => {
    expect(evaluacionSchema.safeParse({ ...evaluacion, [campo]: valor }).success).toBe(false);
  });
});

describe("asignarEvaluacionSchema", () => {
  const entrada = { ramaId: RAMA, plantillaId: PLANTILLA, fechaLimite: "2026-12-29T23:59:00-03:00" };

  it.each(["2026-12-29T23:59:00-03:00", "2026-12-30T02:59:00.000Z"])("takes a deadline with its zone: %s", (fechaLimite) => {
    expect(asignarEvaluacionSchema.parse({ ...entrada, fechaLimite })).toEqual({ ...entrada, fechaLimite });
  });

  it.each(["2026-12-29T23:59", "2026-12-29", ""])("refuses a deadline without a zone: %o", (fechaLimite) => {
    expect(asignarEvaluacionSchema.safeParse({ ...entrada, fechaLimite }).success).toBe(false);
  });

  it.each(["ramaId", "plantillaId"])("asks for a uuid as %s", (campo) => {
    expect(asignarEvaluacionSchema.safeParse({ ...entrada, [campo]: "x" }).success).toBe(false);
  });
});

describe("evaluacionesQuerySchema", () => {
  it("takes a branch or none", () => {
    expect(evaluacionesQuerySchema.parse({})).toEqual({});
    expect(evaluacionesQuerySchema.parse({ ramaId: RAMA })).toEqual({ ramaId: RAMA });
    expect(evaluacionesQuerySchema.safeParse({ ramaId: "x" }).success).toBe(false);
  });
});
