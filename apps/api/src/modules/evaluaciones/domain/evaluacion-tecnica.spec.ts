import type { ApplicationStatus, EvaluacionEstado } from "@repo/models";
import { describe, expect, it } from "vitest";
import { ASIGNADA, makeCodigo, makeEvaluacion, makeOpcionMultiple, makePlantilla, makeRama, PUBLICADA } from "../../../../test/setup/evaluaciones-doubles";
import {
  CorreccionIncompletaError,
  FechaLimiteInvalidaError,
  IntentoCerradoError,
  PlantillaNoActivaError,
  PuntajeFueraDeRangoError,
  RespuestaInvalidaError,
  RespuestaNoCorregibleError,
  TransicionEvaluacionInvalidaError,
} from "./errors/evaluaciones.errors";
import { EvaluacionTecnica } from "./evaluacion-tecnica";
import type { RamaDeEvaluacion } from "./evaluaciones.repository";
import { RespuestaCandidato } from "./respuesta-candidato";

const AHORA = new Date("2026-12-22T12:00:00Z");
const LIMITE = new Date("2026-12-31T02:59:00Z");
const AHORA_VENCIDA = new Date("2027-01-01T12:00:00Z");
const activa = () => makePlantilla({ activa: true, fechaPublicacion: PUBLICADA });
const asignar = (cambios: Partial<Parameters<typeof EvaluacionTecnica.asignar>[0]> = {}) =>
  EvaluacionTecnica.asignar({ ramaId: "rama-1", plantilla: activa(), recruiterUsuarioId: "recruiter-1", fechaLimite: LIMITE, ...cambios }, AHORA);

describe("EvaluacionTecnica.asignar", () => {
  it("waits to be taken, worth what its template adds up to", () => {
    const evaluacion = asignar();

    expect(evaluacion.estado).toBe("Asignada");
    expect(evaluacion.datos).toMatchObject({ ramaId: "rama-1", recruiterUsuarioId: "recruiter-1", fechaAsignacion: AHORA, fechaLimite: LIMITE, puntajeMaximo: 100 });
  });

  it("asks for one Hito by the Recruiter, which names the test, its version and the local deadline", () => {
    const evaluacion = asignar();

    expect(evaluacion.tomarHitos()).toEqual([
      { tipo: "Evaluación asignada", observaciones: 'Test "Frontend semi senior" v1.0, para entregar hasta el 30/12/2026, 23:59.', autorId: "recruiter-1", momento: AHORA },
    ]);
    expect(evaluacion.tomarHitos()).toEqual([]);
  });

  it.each([
    ["a draft", makePlantilla()],
    ["an archived template", makePlantilla({ activa: false, fechaPublicacion: PUBLICADA })],
  ])("refuses %s", (_caso, plantilla) => {
    expect(() => asignar({ plantilla })).toThrow(PlantillaNoActivaError);
  });

  it.each([
    ["this instant", AHORA],
    ["a past one", new Date("2026-12-22T11:59:59Z")],
  ])("refuses %s as deadline", (_caso, fechaLimite) => {
    expect(() => asignar({ fechaLimite })).toThrow(FechaLimiteInvalidaError);
  });
});

describe("esVigente", () => {
  it.each<[EvaluacionEstado, boolean]>([
    ["Asignada", true],
    ["EnCurso", true],
    ["Entregada", false],
    ["PendienteRevision", false],
    ["Corregida", false],
    ["Vencida", false],
    ["Archivada", false],
  ])("is %s current: %s", (estado, vigente) => {
    expect(makeEvaluacion({ estado }).esVigente()).toBe(vigente);
  });
});

describe("cerrarConRama", () => {
  const DESPUES = new Date("2026-12-11T12:00:00Z");
  const ANTES = new Date("2026-12-09T12:00:00Z");

  const cerrada = (estado: EvaluacionEstado, rama: Partial<RamaDeEvaluacion>) => {
    const evaluacion = makeEvaluacion({ estado, fechaVeredicto: estado === "Corregida" ? DESPUES : null });
    evaluacion.cerrarConRama(makeRama(rama));

    return evaluacion;
  };

  it.each<[string, EvaluacionEstado, Partial<RamaDeEvaluacion>, EvaluacionEstado]>([
    ["an open branch leaves an unfinished one", "Asignada", {}, "Asignada"],
    ["an open branch leaves a corrected one", "Corregida", {}, "Corregida"],
    ["an archived branch takes an unfinished one", "EnCurso", { archivada: true, ultimoCierre: DESPUES }, "Archivada"],
    ["an archived branch takes a corrected one", "Corregida", { archivada: true, ultimoCierre: DESPUES }, "Archivada"],
    ["an archived branch takes an expired one", "Vencida", { archivada: true, ultimoCierre: DESPUES }, "Archivada"],
    ["an archived branch leaves an archived one as it is", "Archivada", { archivada: true, ultimoCierre: DESPUES }, "Archivada"],
    ["a branch in Oferta cancels an unfinished one", "PendienteRevision", { status: "Oferta" as ApplicationStatus, ultimoCierre: DESPUES }, "Archivada"],
    ["a rejected branch cancels an unfinished one", "Asignada", { status: "Rechazado" as ApplicationStatus, ultimoCierre: DESPUES }, "Archivada"],
    ["a rejected branch leaves a corrected one", "Corregida", { status: "Rechazado" as ApplicationStatus, ultimoCierre: DESPUES }, "Corregida"],
    ["a branch reactivated after closing cancels what was unfinished by then", "Asignada", { ultimoCierre: DESPUES }, "Archivada"],
    ["a branch reactivated after closing leaves a corrected one", "Corregida", { ultimoCierre: DESPUES }, "Corregida"],
    ["a reactivated branch leaves one assigned after it closed", "Asignada", { ultimoCierre: ANTES }, "Asignada"],
  ])("%s", (_caso, estado, rama, esperado) => {
    expect(cerrada(estado, rama).estado).toBe(esperado);
  });

  it("keeps the outcome of the one it archives, and records no Hito", () => {
    const evaluacion = makeEvaluacion({ estado: "Corregida", fechaVeredicto: DESPUES, puntajeObtenido: 80, aprobada: true });

    evaluacion.cerrarConRama(makeRama({ archivada: true }));

    expect(evaluacion.datos).toMatchObject({ estado: "Archivada", puntajeObtenido: 80, aprobada: true, fechaAsignacion: ASIGNADA });
    expect(evaluacion.tomarHitos()).toEqual([]);
  });
});

describe("ponerAlDia", () => {
  const VENCE = new Date("2026-12-31T02:59:00Z");
  const UN_SEGUNDO_ANTES = new Date("2026-12-31T02:58:59Z");
  const pendiente = () => makeEvaluacion({ fechaLimite: VENCE });

  it("expires one not started exactly at its deadline, with a Hito by SYSTEM dated at the deadline", () => {
    const evaluacion = pendiente();

    evaluacion.ponerAlDia(makeRama(), VENCE);

    expect(evaluacion.estado).toBe("Vencida");
    expect(evaluacion.tomarHitos()).toEqual([{ tipo: "Evaluación vencida", observaciones: "Venció el 30/12/2026, 23:59 sin que se iniciara.", autorId: null, momento: VENCE }]);
  });

  it("leaves it waiting one second before its deadline", () => {
    const evaluacion = pendiente();

    evaluacion.ponerAlDia(makeRama(), UN_SEGUNDO_ANTES);

    expect(evaluacion.estado).toBe("Asignada");
    expect(evaluacion.tomarHitos()).toEqual([]);
  });

  it.each<[string, Partial<RamaDeEvaluacion>]>([
    ["archived", { archivada: true }],
    ["rejected", { status: "Rechazado" }],
    ["reactivated after closing", { ultimoCierre: new Date("2026-12-11T12:00:00Z") }],
  ])("cancels an overdue one instead of expiring it when its branch is %s", (_caso, rama) => {
    const evaluacion = pendiente();

    evaluacion.ponerAlDia(makeRama(rama), AHORA_VENCIDA);

    expect(evaluacion.estado).toBe("Archivada");
    expect(evaluacion.tomarHitos()).toEqual([]);
  });

  it("changes nothing the second time", () => {
    const evaluacion = pendiente();
    evaluacion.ponerAlDia(makeRama(), AHORA_VENCIDA);
    evaluacion.tomarHitos();

    evaluacion.ponerAlDia(makeRama(), AHORA_VENCIDA);

    expect(evaluacion.estado).toBe("Vencida");
    expect(evaluacion.tomarHitos()).toEqual([]);
  });

  it.each<EvaluacionEstado>(["Entregada", "PendienteRevision", "Corregida"])("never expires one that is %s", (estado) => {
    const evaluacion = makeEvaluacion({ estado, fechaLimite: VENCE });

    evaluacion.ponerAlDia(makeRama(), AHORA_VENCIDA);

    expect(evaluacion.estado).toBe(estado);
  });
});

describe("llevaRecordatorio", () => {
  it.each([
    ["more than 24 hours", "2026-12-11T12:00:01Z", true],
    ["exactly 24 hours", "2026-12-11T12:00:00Z", false],
    ["less than 24 hours", "2026-12-11T11:00:00Z", false],
  ])("with %s of notice: %s", (_caso, fechaLimite, esperado) => {
    expect(makeEvaluacion({ fechaLimite: new Date(fechaLimite) }).llevaRecordatorio()).toBe(esperado);
  });
});

describe("toModel", () => {
  it("shows the outcome only once there is a verdict", () => {
    const sinVeredicto = makeEvaluacion({ estado: "PendienteRevision", puntajeObtenido: 40 });
    const corregida = makeEvaluacion({ estado: "Corregida", fechaVeredicto: AHORA, puntajeObtenido: 80, aprobada: true });

    expect(sinVeredicto.toModel(makeRama(), "recruiter-1")).toMatchObject({ puntajeObtenido: null, aprobada: null, fechaVeredicto: null });
    expect(corregida.toModel(makeRama(), "postulante-1")).toMatchObject({ puntajeObtenido: 80, aprobada: true, fechaVeredicto: AHORA.toISOString() });
  });

  it.each([
    ["the responsible Recruiter", "recruiter-1", true],
    ["the Postulante", "postulante-1", false],
  ])("tells whether %s corrects it", (_quien, lectorId, puedeCorregir) => {
    expect(makeEvaluacion().toModel(makeRama(), lectorId)).toMatchObject({ puedeCorregir, puesto: "Frontend Engineer", postulante: "Ana Pérez" });
  });
});

/** A started attempt of the doubles' template: a 40-point choice and a 60-point code item, 45 minutes, a cut of 60. */
const INICIO = new Date("2026-12-22T12:00:00Z");
const FIN = new Date("2026-12-22T12:45:00Z");
const alas = (minutos: number, segundos = 0) => new Date(INICIO.getTime() + minutos * 60_000 + segundos * 1000);

const rindiendo = (cambios: Parameters<typeof makeEvaluacion>[0] = {}) => {
  const evaluacion = makeEvaluacion(cambios);
  evaluacion.iniciar(INICIO);

  return evaluacion;
};

const plantillaDe = (preguntas: Parameters<typeof makePlantilla>[0], puntajeAprobacion = 40) =>
  makePlantilla({ activa: true, fechaPublicacion: PUBLICADA, puntajeAprobacion, ...preguntas });

describe("the clock of an attempt", () => {
  it("has no end before it starts", () => {
    const evaluacion = makeEvaluacion();

    expect(evaluacion.fin()).toBeNull();
    expect(evaluacion.tiempoRestante(INICIO)).toBe(0);
  });

  it("ends after its duration when the deadline is further away", () => {
    expect(rindiendo().fin()).toEqual(FIN);
  });

  it("ends at the deadline when that comes first", () => {
    const fechaLimite = alas(10);

    expect(rindiendo({ fechaLimite }).fin()).toEqual(fechaLimite);
  });

  it.each([
    ["at the start", alas(0), 2700],
    ["a fraction of a second in, rounding up", alas(0, 0.4), 2700],
    ["one second before the end", alas(44, 59), 1],
    ["at the end", FIN, 0],
    ["after it", alas(60), 0],
  ])("tells the seconds left %s", (_caso, ahora, segundos) => {
    expect(rindiendo().tiempoRestante(ahora)).toBe(segundos);
  });

  it("starts only once", () => {
    expect(() => rindiendo().iniciar(INICIO)).toThrow(TransicionEvaluacionInvalidaError);
  });
});

describe("registrarRespuesta", () => {
  it("replaces the earlier answer of the question, keeping its row", () => {
    const evaluacion = rindiendo();
    evaluacion.registrarRespuesta("pregunta-1", "opcion-1", alas(1));
    const [primera] = evaluacion.tomarRespuestas();

    evaluacion.registrarRespuesta("pregunta-1", "opcion-2", alas(2));

    expect(evaluacion.datos.respuestas.map((respuesta) => respuesta.datos)).toEqual([
      { id: primera?.respuesta?.id, preguntaId: "pregunta-1", contenido: "opcion-2", fechaRespuesta: alas(2), puntajeAsignado: null, requiereRevision: false },
    ]);
    expect(evaluacion.tomarRespuestas()).toEqual([{ preguntaId: "pregunta-1", respuesta: evaluacion.datos.respuestas[0] }]);
    expect(evaluacion.tomarRespuestas()).toEqual([]);
  });

  it("removes the answer with an empty one", () => {
    const evaluacion = rindiendo();
    evaluacion.registrarRespuesta("pregunta-2", "const x = 1;", alas(1));

    evaluacion.registrarRespuesta("pregunta-2", "", alas(2));

    expect(evaluacion.datos.respuestas).toEqual([]);
    expect(evaluacion.tomarRespuestas()).toEqual([{ preguntaId: "pregunta-2", respuesta: null }]);
  });

  it.each([
    ["a question of another template", "pregunta-9", "opcion-1"],
    ["something that is not one of its options", "pregunta-1", "opcion-9"],
  ])("refuses %s", (_caso, preguntaId, contenido) => {
    expect(() => rindiendo().registrarRespuesta(preguntaId, contenido, alas(1))).toThrow(RespuestaInvalidaError);
  });

  it("accepts an answer in the last second, and not in the next one", () => {
    expect(() => rindiendo().registrarRespuesta("pregunta-1", "opcion-1", alas(44, 59))).not.toThrow();
    expect(() => rindiendo().registrarRespuesta("pregunta-1", "opcion-1", FIN)).toThrow(IntentoCerradoError);
  });

  it("refuses an answer to a test not started", () => {
    expect(() => makeEvaluacion().registrarRespuesta("pregunta-1", "opcion-1", INICIO)).toThrow(TransicionEvaluacionInvalidaError);
  });
});

describe("entregar", () => {
  it("leaves answered code for a person, with no verdict", () => {
    const evaluacion = rindiendo();
    evaluacion.registrarRespuesta("pregunta-1", "opcion-1", alas(1));
    evaluacion.registrarRespuesta("pregunta-2", "const x = 1;", alas(2));

    evaluacion.entregar(alas(3), "postulante-1");

    expect(evaluacion.estado).toBe("PendienteRevision");
    expect(evaluacion.datos).toMatchObject({ fechaEntrega: alas(3), fechaVeredicto: null, puntajeObtenido: null, aprobada: null });
    expect(evaluacion.datos.respuestas.map((respuesta) => [respuesta.puntajeAsignado, respuesta.requiereRevision])).toEqual([
      [40, false],
      [null, true],
    ]);
    expect(evaluacion.tomarHitos()).toEqual([
      { tipo: "Evaluación entregada", observaciones: 'Entregó "Frontend semi senior" con 2 de 2 preguntas respondidas.', autorId: "postulante-1", momento: alas(3) },
    ]);
  });

  it.each([
    ["only multiple choice", { preguntas: [makeOpcionMultiple()] }, []],
    ["every code item blank", {}, [["pregunta-2", "   "]]],
  ])("issues the verdict at once with %s", (_caso, preguntas, otras) => {
    const evaluacion = rindiendo({ plantilla: plantillaDe(preguntas) });

    for (const [preguntaId, contenido] of [["pregunta-1", "opcion-1"], ...otras] as [string, string][]) {
      evaluacion.registrarRespuesta(preguntaId, contenido, alas(1));
    }

    evaluacion.entregar(alas(3), "postulante-1");

    expect(evaluacion.estado).toBe("Corregida");
    expect(evaluacion.datos).toMatchObject({ puntajeObtenido: 40, aprobada: true, fechaVeredicto: alas(3) });
    expect(evaluacion.evaluadorId).toBeNull();
  });

  it.each([
    ["exactly the cut approves", 40, true, "Aprobó"],
    ["one point short does not", 41, false, "No aprobó"],
  ])("%s", (_caso, corte, aprobada, palabra) => {
    const evaluacion = rindiendo({ plantilla: plantillaDe({}, corte) });
    evaluacion.registrarRespuesta("pregunta-1", "opcion-1", alas(1));

    evaluacion.entregar(alas(3), "postulante-1");

    expect(evaluacion.datos.aprobada).toBe(aprobada);
    expect(evaluacion.tomarHitos().at(-1)).toEqual({
      tipo: "Evaluación corregida",
      observaciones: `${palabra} "Frontend semi senior" con 40 de 100 puntos (corte: ${corte}).`,
      autorId: null,
      momento: alas(3),
    });
  });

  it("scores zero a delivery with nothing answered", () => {
    const evaluacion = rindiendo({ plantilla: plantillaDe({ preguntas: [makeOpcionMultiple(), makeCodigo()] }) });

    evaluacion.entregar(alas(3), "postulante-1");

    expect(evaluacion.datos).toMatchObject({ estado: "Corregida", puntajeObtenido: 0, aprobada: false });
  });

  it("is refused twice", () => {
    const evaluacion = rindiendo();
    evaluacion.entregar(alas(3), "postulante-1");

    expect(() => evaluacion.entregar(alas(4), "postulante-1")).toThrow(TransicionEvaluacionInvalidaError);
  });
});

describe("ponerAlDia over an attempt in progress", () => {
  it("delivers it when its time runs out, by SYSTEM and dated at the end rather than when noticed", () => {
    const evaluacion = rindiendo();
    evaluacion.registrarRespuesta("pregunta-1", "opcion-1", alas(1));

    evaluacion.ponerAlDia(makeRama(), alas(90));

    expect(evaluacion.datos).toMatchObject({ estado: "Corregida", fechaEntrega: FIN, puntajeObtenido: 40 });
    expect(evaluacion.tomarHitos()[0]).toEqual({
      tipo: "Evaluación entregada",
      observaciones: "Se entregó automáticamente al agotarse el tiempo, con 1 de 2 preguntas respondidas.",
      autorId: null,
      momento: FIN,
    });
  });

  it("delivers it at the deadline when that cuts the duration short", () => {
    const fechaLimite = alas(10);
    const evaluacion = rindiendo({ fechaLimite });

    evaluacion.ponerAlDia(makeRama(), fechaLimite);

    expect(evaluacion.datos).toMatchObject({ estado: "Corregida", fechaEntrega: fechaLimite });
  });

  it("leaves it being taken one second before the end", () => {
    const evaluacion = rindiendo();

    evaluacion.ponerAlDia(makeRama(), alas(44, 59));

    expect(evaluacion.estado).toBe("EnCurso");
  });

  it("cancels it instead when its branch closed", () => {
    const evaluacion = rindiendo();

    evaluacion.ponerAlDia(makeRama({ archivada: true }), alas(90));

    expect(evaluacion.estado).toBe("Archivada");
    expect(evaluacion.tomarHitos()).toEqual([]);
  });
});

describe("calificar", () => {
  const CORREGIDA_EN = new Date("2026-12-23T12:00:00Z");
  /** Delivered with the choice right (40 of 40) and some code, still to be scored (of 60). */
  const porCorregir = () =>
    makeEvaluacion({
      estado: "PendienteRevision",
      respuestas: [
        new RespuestaCandidato({ id: "respuesta-1", preguntaId: "pregunta-1", contenido: "opcion-1", fechaRespuesta: AHORA, puntajeAsignado: 40, requiereRevision: false }),
        new RespuestaCandidato({ id: "respuesta-2", preguntaId: "pregunta-2", contenido: "const x = 1;", fechaRespuesta: AHORA, puntajeAsignado: null, requiereRevision: true }),
      ],
    });
  const calificar = (evaluacion: EvaluacionTecnica, puntaje: number, evaluadorId = "recruiter-1", ahora = CORREGIDA_EN) =>
    evaluacion.calificar("respuesta-2", { puntaje, observaciones: "Cancela bien", evaluadorId }, ahora);
  const respuestaDeCodigo = (evaluacion: EvaluacionTecnica) => evaluacion.datos.respuestas.find((respuesta) => respuesta.id === "respuesta-2");

  it.each([0, 60])("takes %i points, between zero and what the question is worth", (puntaje) => {
    const evaluacion = porCorregir();

    calificar(evaluacion, puntaje);

    expect(respuestaDeCodigo(evaluacion)?.datos).toMatchObject({ puntajeAsignado: puntaje, requiereRevision: true });
    expect(respuestaDeCodigo(evaluacion)?.correccion?.datos).toMatchObject({ evaluadorId: "recruiter-1", puntajeAjustado: puntaje, observaciones: "Cancela bien" });
    expect(evaluacion.estado).toBe("PendienteRevision");
    expect(evaluacion.tomarHitos()).toEqual([]);
    expect(evaluacion.tomarRespuestas().map((cambio) => cambio.preguntaId)).toEqual(["pregunta-2"]);
  });

  it.each([-1, 61])("refuses %i points and says which range applies", (puntaje) => {
    const evaluacion = porCorregir();

    expect(() => calificar(evaluacion, puntaje)).toThrow(PuntajeFueraDeRangoError);
    expect(() => calificar(evaluacion, puntaje)).toThrow("El puntaje tiene que estar entre 0 y 60");
    expect(respuestaDeCodigo(evaluacion)?.correccion).toBeNull();
  });

  it("replaces the score, the evaluator and the date when the item is scored again", () => {
    const evaluacion = porCorregir();
    calificar(evaluacion, 30);
    const primera = respuestaDeCodigo(evaluacion)?.correccion?.id;
    const despues = new Date("2026-12-24T12:00:00Z");

    calificar(evaluacion, 50, "recruiter-2", despues);

    expect(respuestaDeCodigo(evaluacion)?.correccion?.datos).toEqual({
      id: primera,
      evaluadorId: "recruiter-2",
      fechaCorreccion: despues,
      observaciones: "Cancela bien",
      puntajeAjustado: 50,
    });
  });

  it.each(["respuesta-1", "respuesta-9"])("does not score %s by hand", (respuestaId) => {
    expect(() => porCorregir().calificar(respuestaId, { puntaje: 1, observaciones: "x", evaluadorId: "recruiter-1" }, CORREGIDA_EN)).toThrow(RespuestaNoCorregibleError);
  });

  it("refuses the verdict while an item has no correction", () => {
    const evaluacion = porCorregir();

    expect(() => evaluacion.emitirVeredicto(CORREGIDA_EN, "recruiter-1")).toThrow(CorreccionIncompletaError);
    expect(() => evaluacion.emitirVeredicto(CORREGIDA_EN, "recruiter-1")).toThrow("Falta corregir 1 ítem de código");
    expect(evaluacion.datos).toMatchObject({ estado: "PendienteRevision", puntajeObtenido: null, aprobada: null });
    expect(evaluacion.tomarHitos()).toEqual([]);
  });

  it("issues the verdict with the scores given, by whoever issues it, and then changes nothing", () => {
    const evaluacion = porCorregir();
    calificar(evaluacion, 20);

    evaluacion.emitirVeredicto(CORREGIDA_EN, "recruiter-1");

    expect(evaluacion.datos).toMatchObject({ estado: "Corregida", puntajeObtenido: 60, aprobada: true, fechaVeredicto: CORREGIDA_EN });
    expect(evaluacion.tomarHitos()).toEqual([expect.objectContaining({ tipo: "Evaluación corregida", autorId: "recruiter-1" })]);
    expect(() => calificar(evaluacion, 0)).toThrow(TransicionEvaluacionInvalidaError);
    expect(() => evaluacion.emitirVeredicto(CORREGIDA_EN, "recruiter-1")).toThrow(TransicionEvaluacionInvalidaError);
  });

  it.each<EvaluacionEstado>(["Asignada", "EnCurso", "Vencida", "Archivada"])("scores nothing while %s", (estado) => {
    expect(() => calificar(makeEvaluacion({ estado }), 1)).toThrow(TransicionEvaluacionInvalidaError);
  });

  it("shows whoever corrects what each part adds up to", () => {
    const evaluacion = porCorregir();
    const leer = () => evaluacion.toCorreccion(makeRama(), "recruiter-1", new Map([["recruiter-1", "Bruno Sosa"]]));

    expect(leer()).toMatchObject({ automatico: { obtenido: 40, maximo: 40 }, puntajeParcial: 40, items: [{ respuestaId: "respuesta-2", puntajeMaximo: 60, correccion: null }] });

    calificar(evaluacion, 25);

    expect(leer()).toMatchObject({
      automatico: { obtenido: 40, maximo: 40 },
      puntajeParcial: 65,
      items: [{ correccion: { puntaje: 25, observaciones: "Cancela bien", evaluador: "Bruno Sosa", fecha: CORREGIDA_EN.toISOString() } }],
    });
  });
});
