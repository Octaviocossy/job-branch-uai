import { EventEmitter2 } from "@nestjs/event-emitter";
import type { EvaluacionEstado } from "@repo/models";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import { makeEvaluacion, makeRama, makeRepositorioEvaluaciones } from "../../../../../test/setup/evaluaciones-doubles";
import { EvaluacionNoEncontradaError, IntentoCerradoError, TransicionEvaluacionInvalidaError } from "../../domain/errors/evaluaciones.errors";
import type { RamaDeEvaluacion } from "../../domain/evaluaciones.repository";
import { EVALUACION_CORREGIDA_EVENT } from "../../domain/events/evaluacion-corregida.event";
import { RespuestaCandidato } from "../../domain/respuesta-candidato";
import { CalificarRespuestaUseCase } from "./calificar-respuesta.use-case";
import { EmitirVeredictoUseCase } from "./emitir-veredicto.use-case";
import { PonerAlDiaUseCase } from "./poner-al-dia.use-case";
import { VerCorreccionUseCase } from "./ver-correccion.use-case";
import { VerEvaluacionUseCase } from "./ver-evaluacion.use-case";

const AHORA = new Date("2026-12-22T12:00:00Z");

/** Delivered with the choice right (40 of 40) and some code, still to be scored (of 60). */
const porCorregir = () =>
  makeEvaluacion({
    estado: "PendienteRevision",
    fechaInicio: AHORA,
    fechaEntrega: AHORA,
    respuestas: [
      new RespuestaCandidato({ id: "respuesta-1", preguntaId: "pregunta-1", contenido: "opcion-1", fechaRespuesta: AHORA, puntajeAsignado: 40, requiereRevision: false }),
      new RespuestaCandidato({ id: "respuesta-2", preguntaId: "pregunta-2", contenido: "const x = 1;", fechaRespuesta: AHORA, puntajeAsignado: null, requiereRevision: true }),
    ],
  });

const casos = (evaluacion = porCorregir(), rama: RamaDeEvaluacion = makeRama()) => {
  const repositorio = makeRepositorioEvaluaciones({ rama, evaluaciones: [evaluacion] });
  const eventos = new EventEmitter2();
  const emit = vi.spyOn(eventos, "emit");
  const logger = makeLogger();
  const ponerAlDia = new PonerAlDiaUseCase(repositorio, eventos, logger);

  return {
    evaluacion,
    rama,
    repositorio,
    emit,
    eventos,
    ver: new VerCorreccionUseCase(repositorio, ponerAlDia, logger),
    calificar: new CalificarRespuestaUseCase(repositorio, ponerAlDia, logger),
    emitir: new EmitirVeredictoUseCase(repositorio, ponerAlDia, logger),
    verEvaluacion: new VerEvaluacionUseCase(repositorio, ponerAlDia, logger),
  };
};

const NOTA = { puntaje: 30, observaciones: "Falta cancelar la llamada anterior" };

const calificar = (uso: ReturnType<typeof casos>, quien = "recruiter-1", puntaje = NOTA.puntaje) =>
  uso.calificar.execute(quien, "evaluacion-1", "respuesta-2", { ...NOTA, puntaje });

beforeEach(() => {
  vi.useFakeTimers({ now: AHORA });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("correcting a test", () => {
  it("reads the items with their rubrics, keeps each score as a draft and then issues the verdict", async () => {
    const uso = casos();

    await expect(uso.ver.execute("recruiter-1", "evaluacion-1")).resolves.toMatchObject({
      evaluacion: { estado: "PendienteRevision", puntajeObtenido: null, puedeCorregir: true },
      automatico: { obtenido: 40, maximo: 40 },
      puntajeParcial: 40,
      items: [{ respuestaId: "respuesta-2", rubrica: "Cancela la llamada pendiente", contenido: "const x = 1;", correccion: null }],
    });
    await expect(calificar(uso)).resolves.toMatchObject({
      puntajeParcial: 70,
      evaluacion: { estado: "PendienteRevision", puntajeObtenido: null },
      items: [{ correccion: { ...NOTA, evaluador: "Bruno Sosa", fecha: AHORA.toISOString() } }],
    });
    await expect(calificar(uso, "recruiter-1", 10)).resolves.toMatchObject({ puntajeParcial: 50 });
    expect(uso.emit).not.toHaveBeenCalled();

    await expect(uso.emitir.execute("recruiter-1", "evaluacion-1")).resolves.toMatchObject({ estado: "Corregida", puntajeObtenido: 50, aprobada: false });
    await expect(uso.ver.execute("recruiter-1", "evaluacion-1")).resolves.toMatchObject({ evaluacion: { estado: "Corregida" }, puntajeParcial: 50 });
  });

  it.each([
    ["CORRECCION_INCOMPLETA", (uso: ReturnType<typeof casos>) => uso.emitir.execute("recruiter-1", "evaluacion-1")],
    ["PUNTAJE_FUERA_DE_RANGO", (uso: ReturnType<typeof casos>) => calificar(uso, "recruiter-1", 61)],
    ["RESPUESTA_NO_CORREGIBLE", (uso: ReturnType<typeof casos>) => uso.calificar.execute("recruiter-1", "evaluacion-1", "respuesta-1", NOTA)],
  ])("refuses with %s", async (codigo, accion) => {
    const uso = casos();

    await expect(accion(uso)).rejects.toMatchObject({ codigo });
    expect(uso.evaluacion.estado).toBe("PendienteRevision");
  });

  it("takes no score and no second verdict once there is one", async () => {
    const uso = casos();
    await calificar(uso);
    await uso.emitir.execute("recruiter-1", "evaluacion-1");

    await expect(calificar(uso)).rejects.toThrow(TransicionEvaluacionInvalidaError);
    await expect(uso.emitir.execute("recruiter-1", "evaluacion-1")).rejects.toThrow(TransicionEvaluacionInvalidaError);
  });

  it.each<EvaluacionEstado>(["Asignada", "Vencida", "Archivada"])("has nothing to correct while %s", async (estado) => {
    await expect(casos(makeEvaluacion({ estado })).ver.execute("recruiter-1", "evaluacion-1")).rejects.toThrow(TransicionEvaluacionInvalidaError);
  });

  it("still reads the correction of one archived after its verdict", async () => {
    const uso = casos();
    await calificar(uso);
    await uso.emitir.execute("recruiter-1", "evaluacion-1");
    uso.rama.archivada = true;

    await expect(uso.ver.execute("recruiter-1", "evaluacion-1")).resolves.toMatchObject({ evaluacion: { estado: "Archivada" }, puntajeParcial: 70 });
  });

  it("goes on with the new responsible after a reassignment, and does not exist for the previous one", async () => {
    const uso = casos();
    await calificar(uso);
    uso.rama.recruiterUsuarioId = "recruiter-2";

    await expect(uso.ver.execute("recruiter-1", "evaluacion-1")).rejects.toThrow(EvaluacionNoEncontradaError);
    await expect(calificar(uso, "recruiter-1")).rejects.toThrow(EvaluacionNoEncontradaError);
    await expect(uso.emitir.execute("recruiter-1", "evaluacion-1")).rejects.toThrow(EvaluacionNoEncontradaError);

    await expect(calificar(uso, "recruiter-2", 60)).resolves.toMatchObject({ items: [{ correccion: { puntaje: 60, evaluador: "Carla Díaz" } }] });
    await expect(uso.emitir.execute("recruiter-2", "evaluacion-1")).resolves.toMatchObject({ estado: "Corregida", puntajeObtenido: 100 });
  });

  it("refuses a score given by someone the branch was reassigned from while they waited for it", async () => {
    const uso = casos();
    const { modificar } = uso.repositorio;
    vi.mocked(uso.repositorio.modificar).mockImplementationOnce((id, cambio) => {
      uso.rama.recruiterUsuarioId = "recruiter-2";

      return modificar(id, cambio);
    });

    await expect(calificar(uso)).rejects.toThrow(EvaluacionNoEncontradaError);
    expect(uso.evaluacion.datos.respuestas[1]?.correccion).toBeNull();
  });

  it.each([
    ["scoring", (uso: ReturnType<typeof casos>) => calificar(uso)],
    ["issuing the verdict", (uso: ReturnType<typeof casos>) => uso.emitir.execute("recruiter-1", "evaluacion-1")],
  ])("cancels the evaluation of a branch that closed and refuses %s", async (_caso, accion) => {
    const uso = casos(porCorregir(), makeRama({ archivada: true }));

    const intento = accion(uso);

    await expect(intento).rejects.toThrow(IntentoCerradoError);
    await expect(intento).rejects.toThrow("El proceso se cerró y el test se canceló");
    expect(uso.evaluacion.estado).toBe("Archivada");
    expect(uso.evaluacion.datos.respuestas[1]?.correccion).toBeNull();
  });

  it("announces the verdict once, for the Postulante and not for the Recruiter who issued it", async () => {
    const uso = casos();
    await calificar(uso);

    await uso.emitir.execute("recruiter-1", "evaluacion-1");

    expect(uso.emit).toHaveBeenCalledExactlyOnceWith(
      EVALUACION_CORREGIDA_EVENT,
      expect.objectContaining({ usuarioId: "postulante-1", recruiterUsuarioId: "recruiter-1", evaluadorId: "recruiter-1", puntajeObtenido: 70, aprobada: true }),
    );
  });
});

describe("invariant 31", () => {
  it("never hands the Postulante the observations or the rubric, before the verdict or after it", async () => {
    const uso = casos();
    await calificar(uso);
    const antes = await uso.verEvaluacion.execute("postulante-1", "evaluacion-1");
    await uso.emitir.execute("recruiter-1", "evaluacion-1");
    const despues = await uso.verEvaluacion.execute("postulante-1", "evaluacion-1");

    const leido = JSON.stringify([antes, despues]);

    expect(antes.puntajeObtenido).toBeNull();
    expect(leido).not.toContain("observaciones");
    expect(leido).not.toContain(NOTA.observaciones);
    expect(leido).not.toContain("Cancela la llamada pendiente");
  });
});
