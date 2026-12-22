import { describe, expect, it } from "vitest";
import {
  asignarEvaluacionSchema,
  calificarRespuestaSchema,
  correccionSchema,
  evaluacionEstadoSchema,
  evaluacionesQuerySchema,
  evaluacionSchema,
  intentoSchema,
  registrarRespuestaSchema,
  respuestaGuardadaSchema,
  resultadoEvaluacionSchema,
  resultadoTecnologiaSchema,
} from "./evaluacion.schema";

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

describe("intentoSchema", () => {
  const base = { enunciado: "¿Qué hook memoiza un valor?", puntaje: 40, tecnologia: "React", respuesta: null };
  const opcion = { id: "3f2504e0-4f89-41d3-9a0c-0305e82c3306", texto: "useMemo" };
  const intento = {
    evaluacionId: evaluacion.id,
    titulo: "Frontend semi senior",
    version: "1.0",
    puesto: "Backend Engineer",
    empresa: "Acme",
    segundosRestantes: 2700,
    preguntas: [
      { tipo: "opcion_multiple", id: "3f2504e0-4f89-41d3-9a0c-0305e82c3304", ...base, opciones: [opcion] },
      { tipo: "codigo", id: "3f2504e0-4f89-41d3-9a0c-0305e82c3305", ...base, tecnologia: null, respuesta: "const x = 1;", lenguaje: "TypeScript", plantillaCodigo: null },
    ],
  };

  it("parses an attempt with a question of each kind", () => {
    expect(intentoSchema.parse(intento)).toEqual(intento);
  });

  it("drops which option is correct and the rubric (invariant 31)", () => {
    const [multiple, codigo] = intento.preguntas;
    const conClave = {
      ...intento,
      preguntas: [
        { ...multiple, opciones: [{ ...opcion, esCorrecta: true }] },
        { ...codigo, rubrica: "secreta" },
      ],
    };

    expect(intentoSchema.parse(conClave)).toEqual(intento);
  });

  it("rejects a negative time left", () => {
    expect(intentoSchema.safeParse({ ...intento, segundosRestantes: -1 }).success).toBe(false);
  });
});

describe("registrarRespuestaSchema", () => {
  it.each(["", "  ", "const x = 1;", "a".repeat(50_000)])("takes an answer, even an empty one that clears it (%#)", (contenido) => {
    expect(registrarRespuestaSchema.parse({ contenido })).toEqual({ contenido });
  });

  it.each([{}, { contenido: null }, { contenido: "a".repeat(50_001) }])("refuses no answer or one too long (%#)", (entrada) => {
    expect(registrarRespuestaSchema.safeParse(entrada).success).toBe(false);
  });
});

describe("respuestaGuardadaSchema", () => {
  it("tells when the answer was saved and the time left", () => {
    const guardada = { fechaRespuesta: "2026-12-22T12:00:00.000Z", segundosRestantes: 0 };

    expect(respuestaGuardadaSchema.parse(guardada)).toEqual(guardada);
  });
});

describe("calificarRespuestaSchema", () => {
  it("takes a score of zero or more with the observations, trimmed", () => {
    expect(calificarRespuestaSchema.parse({ puntaje: 0, observaciones: "  No cancela la llamada  " })).toEqual({ puntaje: 0, observaciones: "No cancela la llamada" });
  });

  it.each([
    ["a negative score", { puntaje: -1, observaciones: "x" }],
    ["a fraction of a point", { puntaje: 1.5, observaciones: "x" }],
    ["no observations", { puntaje: 1 }],
    ["blank observations", { puntaje: 1, observaciones: "   " }],
    ["observations over 5000 characters", { puntaje: 1, observaciones: "a".repeat(5001) }],
  ])("refuses %s", (_caso, entrada) => {
    expect(calificarRespuestaSchema.safeParse(entrada).success).toBe(false);
  });
});

describe("correccionSchema", () => {
  const item = correccionSchema.shape.items.element;
  const sinCorregir = {
    respuestaId: "a1111111-1111-4111-8111-111111111111",
    enunciado: "Implementá un debounce",
    tecnologia: null,
    lenguaje: "TypeScript",
    rubrica: "Cancela la llamada pendiente",
    contenido: "const x = 1;",
    puntajeMaximo: 60,
    correccion: null,
  };

  it("takes an item still waiting for its score, and one already scored", () => {
    const correccion = { puntaje: 45, observaciones: "Bien", evaluador: "Bruno Sosa", fecha: "2026-12-22T12:00:00.000Z" };

    expect(item.parse(sinCorregir)).toEqual(sinCorregir);
    expect(item.parse({ ...sinCorregir, correccion })).toEqual({ ...sinCorregir, correccion });
  });
});

describe("resultadoTecnologiaSchema", () => {
  const resultado = { tecnologia: "React", puntajeObtenido: 0, puntajeMaximo: 20, aprobada: false };

  it("takes the score of one technology, even a zero", () => {
    expect(resultadoTecnologiaSchema.parse(resultado)).toEqual(resultado);
  });

  it.each([
    ["a technology outside the catalog", { tecnologia: "SQL" }],
    ["a negative score", { puntajeObtenido: -1 }],
    ["a technology worth nothing", { puntajeMaximo: 0 }],
  ])("refuses %s", (_caso, cambio) => {
    expect(resultadoTecnologiaSchema.safeParse({ ...resultado, ...cambio }).success).toBe(false);
  });
});

describe("resultadoEvaluacionSchema", () => {
  const impacto = { perfil: "v2.1 — React", antes: 0.25, despues: 0.5 };

  it("takes the evaluation with its result per technology, which may be none", () => {
    expect(resultadoEvaluacionSchema.parse({ evaluacion, tecnologias: [], impacto })).toEqual({ evaluacion, tecnologias: [], impacto });
  });

  it("takes no impact, which is how the Recruiter reads it", () => {
    expect(resultadoEvaluacionSchema.parse({ evaluacion, tecnologias: [], impacto: null }).impacto).toBeNull();
    expect(resultadoEvaluacionSchema.safeParse({ evaluacion, tecnologias: [] }).success).toBe(false);
  });
});
