import { EventEmitter2 } from "@nestjs/event-emitter";
import type { EvaluacionEstado } from "@repo/models";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import { makeEvaluacion, makeOpcionMultiple, makePlantilla, makeRama, makeRepositorioEvaluaciones, PUBLICADA } from "../../../../../test/setup/evaluaciones-doubles";
import { EvaluacionNoEncontradaError, IntentoCerradoError, TransicionEvaluacionInvalidaError } from "../../domain/errors/evaluaciones.errors";
import type { RepositorioEvaluaciones } from "../../domain/evaluaciones.repository";
import { EVALUACION_CORREGIDA_EVENT } from "../../domain/events/evaluacion-corregida.event";
import { EVALUACION_POR_CORREGIR_EVENT } from "../../domain/events/evaluacion-por-corregir.event";
import { EntregarEvaluacionUseCase } from "./entregar-evaluacion.use-case";
import { IniciarEvaluacionUseCase } from "./iniciar-evaluacion.use-case";
import { PonerAlDiaUseCase } from "./poner-al-dia.use-case";
import { RegistrarRespuestaUseCase } from "./registrar-respuesta.use-case";
import { VerEvaluacionUseCase } from "./ver-evaluacion.use-case";
import { VerIntentoUseCase } from "./ver-intento.use-case";

const INICIO = new Date("2026-12-22T12:00:00Z");
const enMinutos = (minutos: number) => vi.setSystemTime(new Date(INICIO.getTime() + minutos * 60_000));

const casos = (datos: Parameters<typeof makeRepositorioEvaluaciones>[0] = {}) => {
  const evaluacion = datos.evaluaciones?.[0] ?? makeEvaluacion();
  const repositorio: RepositorioEvaluaciones = makeRepositorioEvaluaciones({ ...datos, evaluaciones: [evaluacion] });
  const eventos = new EventEmitter2();
  const emit = vi.spyOn(eventos, "emit");
  const logger = makeLogger();
  const ponerAlDia = new PonerAlDiaUseCase(repositorio, eventos, logger);

  return {
    evaluacion,
    repositorio,
    emit,
    ponerAlDia,
    iniciar: new IniciarEvaluacionUseCase(repositorio, ponerAlDia, logger),
    intento: new VerIntentoUseCase(repositorio, ponerAlDia, logger),
    responder: new RegistrarRespuestaUseCase(repositorio, ponerAlDia, logger),
    entregar: new EntregarEvaluacionUseCase(repositorio, ponerAlDia, logger),
    ver: new VerEvaluacionUseCase(repositorio, ponerAlDia, logger),
  };
};

/** The attempt as the double's Postulante leaves it: the choice right and, if given, some code. */
async function rendir({ iniciar, responder }: ReturnType<typeof casos>, codigo?: string) {
  await iniciar.execute("postulante-1", "evaluacion-1");
  await responder.execute("postulante-1", "evaluacion-1", "pregunta-1", "opcion-1");

  if (codigo !== undefined) {
    await responder.execute("postulante-1", "evaluacion-1", "pregunta-2", codigo);
  }
}

beforeEach(() => {
  vi.useFakeTimers({ now: INICIO });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("taking a test", () => {
  it("starts the server's clock, saves each answer and tells the time left", async () => {
    const { iniciar, intento, responder } = casos();

    await expect(iniciar.execute("postulante-1", "evaluacion-1")).resolves.toMatchObject({ estado: "EnCurso", fechaInicio: INICIO.toISOString() });
    enMinutos(5);
    await expect(responder.execute("postulante-1", "evaluacion-1", "pregunta-1", "opcion-2")).resolves.toEqual({
      fechaRespuesta: "2026-12-22T12:05:00.000Z",
      segundosRestantes: 2400,
    });

    await expect(intento.execute("postulante-1", "evaluacion-1")).resolves.toMatchObject({
      evaluacionId: "evaluacion-1",
      titulo: "Frontend semi senior",
      version: "1.0",
      puesto: "Frontend Engineer",
      empresa: "Mercado Libre",
      segundosRestantes: 2400,
      preguntas: [
        { id: "pregunta-1", respuesta: "opcion-2" },
        { id: "pregunta-2", respuesta: null },
      ],
    });
  });

  it.each<EvaluacionEstado>(["Asignada", "PendienteRevision", "Corregida"])("has no attempt to read while %s", async (estado) => {
    const { intento } = casos({ evaluaciones: [makeEvaluacion({ estado })] });

    await expect(intento.execute("postulante-1", "evaluacion-1")).rejects.toThrow(TransicionEvaluacionInvalidaError);
  });

  it("refuses a late answer and keeps the delivery it caused", async () => {
    const uso = casos();
    await rendir(uso);
    enMinutos(46);

    await expect(uso.responder.execute("postulante-1", "evaluacion-1", "pregunta-1", "opcion-2")).rejects.toThrow("El tiempo terminó: se entregó lo que habías respondido");

    expect(uso.evaluacion.datos).toMatchObject({ estado: "Corregida", fechaEntrega: new Date("2026-12-22T12:45:00Z"), puntajeObtenido: 40 });
    expect(uso.emit).toHaveBeenCalledExactlyOnceWith(EVALUACION_CORREGIDA_EVENT, expect.objectContaining({ puntajeObtenido: 40, evaluadorId: null }));
  });

  it.each([
    ["its deadline passed", {}, "El plazo venció: ya no podés iniciar este test"],
    ["its branch closed", { rama: makeRama({ archivada: true }) }, "El proceso se cerró y el test se canceló"],
  ])("does not start a test once %s", async (_caso, datos, mensaje) => {
    const uso = casos(datos);
    vi.setSystemTime(new Date("2027-01-01T12:00:00Z"));

    const intento = uso.iniciar.execute("postulante-1", "evaluacion-1");

    await expect(intento).rejects.toThrow(IntentoCerradoError);
    await expect(intento).rejects.toThrow(mensaje);
    expect(uso.evaluacion.datos.fechaInicio).toBeNull();
  });

  it.each(["postulante-2", "recruiter-1"])("does not exist for %s, and changes nothing", async (quien) => {
    const { iniciar, intento, responder, entregar, repositorio } = casos();

    for (const accion of [
      () => iniciar.execute(quien, "evaluacion-1"),
      () => intento.execute(quien, "evaluacion-1"),
      () => responder.execute(quien, "evaluacion-1", "pregunta-1", "opcion-1"),
      () => entregar.execute(quien, "evaluacion-1"),
    ]) {
      await expect(accion()).rejects.toThrow(EvaluacionNoEncontradaError);
    }

    expect(repositorio.modificar).not.toHaveBeenCalled();
  });

  it("answers EVALUACION_NO_ENCONTRADA for one that does not exist", async () => {
    await expect(casos().iniciar.execute("postulante-1", "evaluacion-9")).rejects.toThrow(EvaluacionNoEncontradaError);
  });
});

describe("delivering", () => {
  it("tells the Recruiter once that there is code to score", async () => {
    const uso = casos();
    await rendir(uso, "const x = 1;");

    await expect(uso.entregar.execute("postulante-1", "evaluacion-1")).resolves.toMatchObject({ estado: "PendienteRevision", puntajeObtenido: null, aprobada: null });
    await uso.ponerAlDia.execute("evaluacion-1");

    expect(uso.emit).toHaveBeenCalledExactlyOnceWith(EVALUACION_POR_CORREGIR_EVENT, {
      evaluacionId: "evaluacion-1",
      ramaId: "rama-1",
      recruiterUsuarioId: "recruiter-1",
      postulante: "Ana Pérez",
      puesto: "Frontend Engineer",
      titulo: "Frontend semi senior",
    });
  });

  it("announces once the verdict issued on delivery", async () => {
    const plantilla = makePlantilla({ activa: true, fechaPublicacion: PUBLICADA, preguntas: [makeOpcionMultiple()], puntajeAprobacion: 40 });
    const uso = casos({ evaluaciones: [makeEvaluacion({ plantilla, puntajeMaximo: 40 })] });
    await rendir(uso);

    await expect(uso.entregar.execute("postulante-1", "evaluacion-1")).resolves.toMatchObject({ estado: "Corregida", puntajeObtenido: 40, aprobada: true });
    await expect(uso.entregar.execute("postulante-1", "evaluacion-1")).rejects.toThrow(TransicionEvaluacionInvalidaError);

    expect(uso.emit).toHaveBeenCalledExactlyOnceWith(EVALUACION_CORREGIDA_EVENT, {
      evaluacionId: "evaluacion-1",
      ramaId: "rama-1",
      usuarioId: "postulante-1",
      recruiterUsuarioId: "recruiter-1",
      evaluadorId: null,
      postulante: "Ana Pérez",
      puesto: "Frontend Engineer",
      titulo: "Frontend semi senior",
      aprobada: true,
      puntajeObtenido: 40,
      puntajeMaximo: 40,
    });
  });
});

describe("invariant 31", () => {
  it("hands the Postulante neither which option is correct nor a rubric, during the attempt or after it", async () => {
    const uso = casos();
    await rendir(uso, "const x = 1;");
    const durante = [await uso.intento.execute("postulante-1", "evaluacion-1"), await uso.ver.execute("postulante-1", "evaluacion-1")];
    await uso.entregar.execute("postulante-1", "evaluacion-1");
    const despues = await uso.ver.execute("postulante-1", "evaluacion-1");

    const leido = JSON.stringify([durante, despues]);

    expect(leido).not.toContain("esCorrecta");
    expect(leido).not.toContain("rubrica");
    expect(leido).not.toContain("Cancela la llamada pendiente");
  });
});
