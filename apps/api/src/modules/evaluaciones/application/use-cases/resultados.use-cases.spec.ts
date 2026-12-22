import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import {
  CORREGIDA,
  makeCodigo,
  makeCorregida,
  makeEvaluacion,
  makeOpcionMultiple,
  makePlantilla,
  makeRama,
  makeRepositorioEvaluaciones,
  makeRepositorioResultados,
  PROTOTIPO_16_14,
  PUBLICADA,
} from "../../../../../test/setup/evaluaciones-doubles";
import { CorreccionManual } from "../../domain/correccion-manual";
import { EvaluacionNoEncontradaError, ResultadoNoDisponibleError } from "../../domain/errors/evaluaciones.errors";
import type { EvaluacionTecnica } from "../../domain/evaluacion-tecnica";
import type { RamaDeEvaluacion } from "../../domain/evaluaciones.repository";
import { RespuestaCandidato } from "../../domain/respuesta-candidato";
import { ConsolidarPendientesUseCase } from "./consolidar-pendientes.use-case";
import { ConsolidarResultadosUseCase } from "./consolidar-resultados.use-case";
import { VerResultadoUseCase } from "./ver-resultado.use-case";

const casos = (evaluacion: EvaluacionTecnica = makeCorregida(PROTOTIPO_16_14), rama: RamaDeEvaluacion = makeRama()) => {
  const evaluaciones = makeRepositorioEvaluaciones({ rama, evaluaciones: [evaluacion] });
  const { repositorio, guardadosDe } = makeRepositorioResultados([evaluacion]);
  const logger = makeLogger();
  const consolidar = new ConsolidarResultadosUseCase(evaluaciones, repositorio, logger);

  return {
    evaluaciones,
    repositorio,
    guardadosDe,
    logger,
    consolidar,
    pendientes: new ConsolidarPendientesUseCase(repositorio, consolidar, logger),
    ver: new VerResultadoUseCase(evaluaciones, logger),
  };
};

const sinVeredicto = { fechaVeredicto: null, puntajeObtenido: null, aprobada: null };

describe("ConsolidarResultadosUseCase", () => {
  it("stores one result per declared technology, and only once", async () => {
    const uso = casos();

    await uso.consolidar.execute("evaluacion-1");
    const primera = uso.guardadosDe("evaluacion-1");
    await uso.consolidar.execute("evaluacion-1");

    expect(primera.map((resultado) => [resultado.tecnologia, resultado.aprobada])).toEqual([
      ["GraphQL", true],
      ["Node.js", false],
      ["PostgreSQL", false],
      ["React", true],
      ["TypeScript", true],
    ]);
    expect(uso.guardadosDe("evaluacion-1")).toEqual(primera);
  });

  it("warns, and stores nothing, when no question declares a technology", async () => {
    const uso = casos(makeCorregida([{ tecnologia: null, puntaje: 100, obtenido: 80 }]));

    await uso.consolidar.execute("evaluacion-1");

    expect(uso.repositorio.guardar).not.toHaveBeenCalled();
    expect(uso.logger.warn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("evaluacion-1"));
  });

  it.each([
    ["an expired one", "Vencida"],
    ["one cancelled without a verdict", "Archivada"],
  ] as const)("stores nothing of %s", async (_caso, estado) => {
    const uso = casos(makeCorregida(PROTOTIPO_16_14, { estado, ...sinVeredicto }));

    await uso.consolidar.execute("evaluacion-1");

    expect(uso.repositorio.guardar).not.toHaveBeenCalled();
  });
});

describe("ConsolidarPendientesUseCase", () => {
  it("stores what a lost event left out, and then finds nothing", async () => {
    const uso = casos();

    await uso.pendientes.execute();
    await uso.pendientes.execute();

    expect(uso.guardadosDe("evaluacion-1")).toHaveLength(5);
    expect(uso.repositorio.guardar).toHaveBeenCalledOnce();
  });

  it("goes on with the rest when one fails", async () => {
    const execute = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValue(undefined);
    const { repositorio } = makeRepositorioResultados([], { buscarSinConsolidar: vi.fn().mockResolvedValue(["una", "otra"]) });
    const logger = makeLogger();

    await new ConsolidarPendientesUseCase(repositorio, { execute } as unknown as ConsolidarResultadosUseCase, logger).execute();

    expect(execute.mock.calls).toEqual([["una"], ["otra"]]);
    expect(logger.error).toHaveBeenCalledOnce();
  });
});

describe("VerResultadoUseCase", () => {
  it.each([
    ["the Postulante", "postulante-1", false],
    ["the responsible Recruiter", "recruiter-1", true],
  ])("reads it to %s, without waiting for the stored rows", async (_quien, lector, puedeCorregir) => {
    const uso = casos();

    const resultado = await uso.ver.execute(lector, "evaluacion-1");

    expect(resultado.evaluacion).toMatchObject({ puntajeObtenido: 63, puntajeMaximo: 100, aprobada: true, puedeCorregir });
    expect(resultado.tecnologias).toHaveLength(5);
    expect(resultado.tecnologias[1]).toEqual({ tecnologia: "Node.js", puntajeObtenido: 14, puntajeMaximo: 25, aprobada: false });
    expect(uso.repositorio.guardar).not.toHaveBeenCalled();
  });

  it.each([
    ["an approved one that alone makes its branch count", true, true, 1, { antes: 0, despues: 0.25 }],
    ["an approved one on a branch that already counted", true, false, 2, { antes: 0.5, despues: 0.5 }],
    ["a failed one on a branch that does not count", false, true, 1, { antes: 0.25, despues: 0.25 }],
    ["a failed one on a branch that already counted", false, false, 2, { antes: 0.5, despues: 0.5 }],
  ])("tells the Postulante what the ROI of the profile is with and without it: %s", async (_caso, aprobada, soloPorEsta, entrevistas, esperado) => {
    const uso = casos(makeCorregida(PROTOTIPO_16_14, { aprobada }));
    vi.mocked(uso.evaluaciones.rendimientoDelPerfil).mockResolvedValue({ perfil: "v2.1 — React", postulaciones: 4, entrevistas, soloPorEsta });

    const { impacto } = await uso.ver.execute("postulante-1", "evaluacion-1");

    expect(impacto).toEqual({ perfil: "v2.1 — React", ...esperado });
    expect(uso.evaluaciones.rendimientoDelPerfil).toHaveBeenCalledExactlyOnceWith("evaluacion-1");
  });

  it("tells the Recruiter no impact, and does not even read the profile's ROI", async () => {
    const uso = casos();

    expect((await uso.ver.execute("recruiter-1", "evaluacion-1")).impacto).toBeNull();
    expect(uso.evaluaciones.rendimientoDelPerfil).not.toHaveBeenCalled();
  });

  it.each([
    ["a stranger", "otro"],
    ["the previous responsible Recruiter", "recruiter-1"],
  ])("does not exist to %s", async (_quien, lector) => {
    const uso = casos(makeCorregida(PROTOTIPO_16_14), makeRama({ recruiterUsuarioId: "recruiter-2" }));

    await expect(uso.ver.execute(lector, "evaluacion-1")).rejects.toThrow(EvaluacionNoEncontradaError);
  });

  it("does not find an unknown evaluation", async () => {
    await expect(casos().ver.execute("postulante-1", "otra")).rejects.toThrow(EvaluacionNoEncontradaError);
  });

  it.each(["Asignada", "PendienteRevision", "Vencida", "Archivada"] as const)("has nothing to show without a verdict (%s)", async (estado) => {
    const uso = casos(makeEvaluacion({ estado }));

    await expect(uso.ver.execute("postulante-1", "evaluacion-1")).rejects.toThrow(ResultadoNoDisponibleError);
  });

  it("never carries the key: no correct option, rubric or observations (invariant 31)", async () => {
    const correccion = new CorreccionManual({
      id: "correccion-1",
      evaluadorId: "recruiter-1",
      fechaCorreccion: CORREGIDA,
      observaciones: "No cancela la llamada",
      puntajeAjustado: 30,
    });
    const uso = casos(
      makeEvaluacion({
        plantilla: makePlantilla({ activa: true, fechaPublicacion: PUBLICADA, preguntas: [makeOpcionMultiple(), makeCodigo()] }),
        estado: "Corregida",
        fechaVeredicto: CORREGIDA,
        puntajeObtenido: 70,
        aprobada: true,
        respuestas: [
          new RespuestaCandidato({ id: "respuesta-1", preguntaId: "pregunta-1", contenido: "opcion-1", fechaRespuesta: CORREGIDA, puntajeAsignado: 40, requiereRevision: false }),
          new RespuestaCandidato({
            id: "respuesta-2",
            preguntaId: "pregunta-2",
            contenido: "x",
            fechaRespuesta: CORREGIDA,
            puntajeAsignado: 30,
            requiereRevision: true,
            correccion,
          }),
        ],
      }),
    );

    const leido = JSON.stringify(await uso.ver.execute("postulante-1", "evaluacion-1"));

    for (const clave of ["esCorrecta", "rubrica", "observaciones", "Cancela la llamada pendiente", "No cancela la llamada", "opcion-1"]) {
      expect(leido).not.toContain(clave);
    }
  });
});
