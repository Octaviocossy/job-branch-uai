import type { EventEmitter2 } from "@nestjs/event-emitter";
import type { Application, CloneApplicationInput, Hito } from "@repo/models";
import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { BranchRepository } from "../../domain/branch.repository";
import { DestinoDeClonInvalidoError } from "../../domain/errors/postulacion.errors";
import { HITO_CREATED_EVENT } from "../../domain/events/hito-created.event";
import { CloneBranchUseCase } from "./clone-branch.use-case";

const destino: CloneApplicationInput = { destino: "publicada", vacanteId: "v2" };

function setup(clone: BranchRepository["clone"]) {
  const repo = { clone } as unknown as BranchRepository;
  const eventEmitter = { emit: vi.fn() } as unknown as EventEmitter2;

  return { repo, eventEmitter, useCase: new CloneBranchUseCase(repo, makeLogger(), eventEmitter) };
}

describe("CloneBranchUseCase", () => {
  it("returns null and announces nothing when the caller does not manage the branch", async () => {
    const { repo, eventEmitter, useCase } = setup(vi.fn().mockResolvedValue(null));

    const result = await useCase.execute("b1", "u1", destino);

    expect(repo.clone).toHaveBeenCalledWith("b1", "u1", destino);
    expect(result).toBeNull();
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });

  it("returns the new branch and announces that a process started, after persisting it", async () => {
    const application = { id: "b2", status: "Enviado" } as Application;
    const hito = { id: "h9", ramaId: "b2", tipo: "Postulación", status: "Enviado" } as Hito;
    const clone = vi.fn().mockResolvedValue({ application, hito, usuarioId: "p1", recruiterUsuarioId: "r1" });
    const { eventEmitter, useCase } = setup(clone);

    const result = await useCase.execute("b1", "r1", destino);

    expect(result).toBe(application);
    expect(eventEmitter.emit).toHaveBeenCalledWith(HITO_CREATED_EVENT, {
      branchId: "b2",
      hito,
      autorId: "r1",
      estadoAnterior: null,
      usuarioId: "p1",
      recruiterUsuarioId: "r1",
    });
    expect(clone.mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(eventEmitter.emit).mock.invocationCallOrder[0] ?? 0);
  });

  it("lets the repository's refusal through and announces nothing", async () => {
    const { eventEmitter, useCase } = setup(vi.fn().mockRejectedValue(new DestinoDeClonInvalidoError()));

    await expect(useCase.execute("b1", "u1", destino)).rejects.toMatchObject({ codigo: "DESTINO_DE_CLON_INVALIDO" });
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });
});
