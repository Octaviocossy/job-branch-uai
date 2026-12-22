import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import { makeSuscripcion, makeSuscripcionRepository, makeVacante, makeVacanteRepository } from "../../../../../test/setup/publicaciones-doubles";
import type { EmitirNotificacionUseCase, ResultadoEmision } from "./emitir-notificacion.use-case";
import { NotificarNuevaVacanteUseCase } from "./notificar-nueva-vacante.use-case";

function setup(resultado: ResultadoEmision | Error, estado: "Publicada" | "Cerrada" = "Publicada") {
  const vacantes = makeVacanteRepository({ buscarPorId: vi.fn().mockResolvedValue({ vacante: makeVacante({ estado }), recruiterNombre: "Rita" }) });
  const suscripciones = makeSuscripcionRepository([], {
    buscarCoincidentes: vi.fn().mockResolvedValue([makeSuscripcion({ id: "a" }), makeSuscripcion({ id: "b" }), makeSuscripcion({ id: "c", usuarioId: "postulante-2" })]),
  });
  const execute = resultado instanceof Error ? vi.fn().mockRejectedValue(resultado) : vi.fn().mockResolvedValue(resultado);

  return {
    vacantes,
    suscripciones,
    execute,
    useCase: new NotificarNuevaVacanteUseCase(vacantes, suscripciones, { execute } as unknown as EmitirNotificacionUseCase, makeLogger()),
  };
}

describe("NotificarNuevaVacanteUseCase", () => {
  it("notifies each Postulante once and counts every alert that matched", async () => {
    const { vacantes, suscripciones, execute, useCase } = setup("emitida");

    await useCase.execute("vacante-1");

    expect(execute.mock.calls.map(([datos]) => datos.usuarioId)).toEqual(["postulante-1", "postulante-2"]);
    expect(suscripciones.registrarCoincidencias).toHaveBeenCalledWith("vacante-1", ["a", "b"]);
    expect(suscripciones.registrarCoincidencias).toHaveBeenCalledWith("vacante-1", ["c"]);
    expect(vacantes.marcarNotificada).toHaveBeenCalledWith("vacante-1");
  });

  it("does not count a vacancy whose notification the Postulante turned off", async () => {
    const { suscripciones, useCase } = setup("omitida");

    await useCase.execute("vacante-1");

    expect(suscripciones.registrarCoincidencias).not.toHaveBeenCalled();
  });

  it("leaves the vacancy to be retried when it fails half way", async () => {
    const { vacantes, useCase } = setup(new Error("database down"));

    await expect(useCase.execute("vacante-1")).rejects.toThrow("database down");
    expect(vacantes.marcarNotificada).not.toHaveBeenCalled();
  });

  it("notifies nobody about a vacancy already closed", async () => {
    const { execute, useCase } = setup("emitida", "Cerrada");

    await useCase.execute("vacante-1");

    expect(execute).not.toHaveBeenCalled();
  });
});
