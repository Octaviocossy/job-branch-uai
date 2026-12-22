import type { EventEmitter2 } from "@nestjs/event-emitter";
import type { Application, Hito } from "@repo/models";
import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { BranchRepository } from "../../domain/branch.repository";
import { BRANCH_ARCHIVED_EVENT } from "../../domain/events/branch-archived.event";
import { ArchiveBranchUseCase } from "./archive-branch.use-case";

const actual = (cambios: Partial<Application> = {}) => ({ id: "b1", status: "RRHH", archived: false, puedeGestionar: true, ...cambios }) as Application;

const MOTIVO = { motivo: "Acepté otra oferta" };

function setup(branch: Application | null, archive = vi.fn()) {
  const repo = { findById: vi.fn().mockResolvedValue(branch), archive } as unknown as BranchRepository;
  const eventEmitter = { emit: vi.fn() } as unknown as EventEmitter2;

  return { repo, eventEmitter, useCase: new ArchiveBranchUseCase(repo, makeLogger(), eventEmitter) };
}

describe("ArchiveBranchUseCase", () => {
  it("archives with the reason and emits branch.archived with the Hito it appended", async () => {
    const branch = actual({ archived: true });
    const hito = { id: "h9" } as Hito;
    const archive = vi.fn().mockResolvedValue({ application: branch, hito, usuarioId: "u1", recruiterUsuarioId: null });
    const { eventEmitter, useCase } = setup(actual(), archive);

    const result = await useCase.execute("b1", "u1", MOTIVO);

    expect(archive).toHaveBeenCalledWith("b1", "u1", "Acepté otra oferta");
    expect(eventEmitter.emit).toHaveBeenCalledWith(BRANCH_ARCHIVED_EVENT, { branch, hitoId: "h9", autorId: "u1", usuarioId: "u1", recruiterUsuarioId: null });
    expect(result).toBe(branch);
  });

  it.each(["Oferta", "Rechazado"] as const)("archives a branch that ended in %s", async (status) => {
    const archive = vi.fn().mockResolvedValue({ application: actual({ status, archived: true }), hito: { id: "h9" }, usuarioId: "u1", recruiterUsuarioId: null });
    const { useCase } = setup(actual({ status }), archive);

    await expect(useCase.execute("b1", "u1", MOTIVO)).resolves.toMatchObject({ status, archived: true });
  });

  it("refuses a branch that is archived already, with its code", async () => {
    const { repo, eventEmitter, useCase } = setup(actual({ archived: true }));

    await expect(useCase.execute("b1", "u1", MOTIVO)).rejects.toMatchObject({ codigo: "POSTULACION_ARCHIVADA" });
    expect(repo.archive).not.toHaveBeenCalled();
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });

  it.each([
    ["does not reach the caller", null],
    ["is not theirs to work on", actual({ puedeGestionar: false })],
  ])("returns null when the branch %s", async (_caso, branch) => {
    const { repo, eventEmitter, useCase } = setup(branch);

    expect(await useCase.execute("b1", "u1", MOTIVO)).toBeNull();
    expect(repo.archive).not.toHaveBeenCalled();
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });

  it("does not emit an event when the repository archived nothing", async () => {
    const { eventEmitter, useCase } = setup(actual(), vi.fn().mockResolvedValue(null));

    expect(await useCase.execute("b1", "u1", MOTIVO)).toBeNull();
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });

  it("says the branch was archived when someone else archived it first", async () => {
    const { repo, eventEmitter, useCase } = setup(actual(), vi.fn().mockResolvedValue(null));
    vi.mocked(repo.findById)
      .mockResolvedValueOnce(actual())
      .mockResolvedValue(actual({ archived: true }));

    await expect(useCase.execute("b1", "u1", MOTIVO)).rejects.toMatchObject({ codigo: "POSTULACION_ARCHIVADA" });
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });
});
