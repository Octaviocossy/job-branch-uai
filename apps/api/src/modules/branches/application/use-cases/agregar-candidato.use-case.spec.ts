import type { EventEmitter2 } from "@nestjs/event-emitter";
import type { Application, Hito } from "@repo/models";
import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { BranchRepository } from "../../domain/branch.repository";
import { PostulacionDuplicadaError, SinPerfilSalidaError, VacanteInexistenteError } from "../../domain/errors/postulacion.errors";
import { HITO_CREATED_EVENT } from "../../domain/events/hito-created.event";
import { AgregarCandidatoUseCase } from "./agregar-candidato.use-case";

function setup(agregarCandidato: BranchRepository["agregarCandidato"]) {
  const repo = { agregarCandidato } as unknown as BranchRepository;
  const eventEmitter = { emit: vi.fn() } as unknown as EventEmitter2;

  return { repo, eventEmitter, useCase: new AgregarCandidatoUseCase(repo, makeLogger(), eventEmitter) };
}

describe("AgregarCandidatoUseCase", () => {
  it("returns the new branch and announces it to the Postulante, after persisting it", async () => {
    const application = { id: "b1", status: "Enviado" } as Application;
    const hito = { id: "h1", ramaId: "b1", tipo: "Postulación", status: "Enviado" } as Hito;
    const agregar = vi.fn().mockResolvedValue({ application, hito, usuarioId: "p1", recruiterUsuarioId: "r1" });
    const { eventEmitter, useCase } = setup(agregar);

    const result = await useCase.execute("v1", "r1", { postulanteId: "p1" });

    expect(agregar).toHaveBeenCalledWith("r1", "v1", "p1");
    expect(result).toBe(application);
    expect(eventEmitter.emit).toHaveBeenCalledWith(HITO_CREATED_EVENT, {
      branchId: "b1",
      hito,
      autorId: "r1",
      estadoAnterior: null,
      usuarioId: "p1",
      recruiterUsuarioId: "r1",
    });
    expect(agregar.mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(eventEmitter.emit).mock.invocationCallOrder[0] ?? 0);
  });

  it.each([
    ["SIN_PERFIL_SALIDA", new SinPerfilSalidaError()],
    ["YA_POSTULADO", new PostulacionDuplicadaError("b0")],
    ["VACANTE_NO_ENCONTRADA", new VacanteInexistenteError()],
  ])("lets the %s refusal through and announces nothing", async (codigo, error) => {
    const { eventEmitter, useCase } = setup(vi.fn().mockRejectedValue(error));

    await expect(useCase.execute("v1", "r1", { postulanteId: "p1" })).rejects.toMatchObject({ codigo });
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });
});
