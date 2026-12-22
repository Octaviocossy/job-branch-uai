import type { Correccion, Evaluacion, Intento, ResultadoEvaluacion } from "@/models";

/** A test assigned to Ada Lovelace (see `sessionWith`) and not started yet, as she reads it. */
export function evaluacion(overrides: Partial<Evaluacion> = {}): Evaluacion {
  return {
    id: "e1111111-1111-4111-8111-111111111111",
    ramaId: "b1111111-1111-4111-8111-111111111111",
    plantilla: {
      titulo: "React avanzado",
      version: "1.0",
      tecnologias: ["React", "TypeScript"],
      duracionMinutos: 45,
      puntajeAprobacion: 12,
      cantidadPreguntas: 2,
    },
    puesto: "Senior Frontend Engineer",
    empresa: "Mercado Libre",
    postulante: "Ada Lovelace",
    estado: "Asignada",
    fechaAsignacion: "2026-12-21T12:00:00.000Z",
    fechaLimite: "2026-12-28T18:00:00.000Z",
    fechaInicio: null,
    fechaEntrega: null,
    fechaVeredicto: null,
    puntajeMaximo: 20,
    puntajeObtenido: null,
    aprobada: null,
    puedeCorregir: false,
    ...overrides,
  };
}

/** The attempt of `evaluacion()`, just started: a multiple-choice question and a code item with a starter. */
export function intento(overrides: Partial<Intento> = {}): Intento {
  return {
    evaluacionId: "e1111111-1111-4111-8111-111111111111",
    titulo: "React avanzado",
    version: "1.0",
    puesto: "Senior Frontend Engineer",
    empresa: "Mercado Libre",
    segundosRestantes: 2700,
    preguntas: [
      {
        id: "a1111111-1111-4111-8111-111111111111",
        tipo: "opcion_multiple",
        enunciado: "¿Qué hook memoiza un valor?",
        puntaje: 8,
        tecnologia: "React",
        respuesta: null,
        opciones: [
          { id: "c1111111-1111-4111-8111-111111111111", texto: "useMemo" },
          { id: "c2222222-2222-4222-8222-222222222222", texto: "useEffect" },
        ],
      },
      {
        id: "a2222222-2222-4222-8222-222222222222",
        tipo: "codigo",
        enunciado: "Implementá un debounce",
        puntaje: 12,
        tecnologia: null,
        respuesta: null,
        lenguaje: "TypeScript",
        plantillaCodigo: "function debounce() {}",
      },
    ],
    ...overrides,
  };
}

/** The correction of `evaluacion()` delivered and read by its Recruiter: the choice right, one code item to score. */
export function correccion(overrides: Partial<Correccion> = {}): Correccion {
  return {
    evaluacion: evaluacion({ estado: "PendienteRevision", puedeCorregir: true, fechaInicio: "2026-12-22T12:00:00.000Z", fechaEntrega: "2026-12-22T12:30:00.000Z" }),
    automatico: { obtenido: 8, maximo: 8 },
    puntajeParcial: 8,
    items: [
      {
        respuestaId: "d2222222-2222-4222-8222-222222222222",
        enunciado: "Implementá un debounce",
        tecnologia: null,
        lenguaje: "TypeScript",
        rubrica: "Cancela la llamada pendiente",
        contenido: "function debounce(fn) { return fn; }",
        puntajeMaximo: 12,
        correccion: null,
      },
    ],
    ...overrides,
  };
}

/**
 * The result of `evaluacion()` once corrected, as its Postulante reads it: 15 of 20 against a cut of 12, with a gap in
 * TypeScript, moving the ROI of the profile from 25% to 37.5%.
 */
export function resultado(overrides: Partial<ResultadoEvaluacion> = {}): ResultadoEvaluacion {
  return {
    evaluacion: evaluacion({ estado: "Corregida", fechaVeredicto: "2026-12-23T15:00:00.000Z", puntajeObtenido: 15, aprobada: true }),
    tecnologias: [
      { tecnologia: "React", puntajeObtenido: 9, puntajeMaximo: 10, aprobada: true },
      { tecnologia: "TypeScript", puntajeObtenido: 5, puntajeMaximo: 9, aprobada: false },
    ],
    impacto: { perfil: "v2.1 — React", antes: 0.25, despues: 0.375 },
    ...overrides,
  };
}
