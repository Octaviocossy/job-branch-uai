import type { EventEmitter2 } from "@nestjs/event-emitter";
import type { BranchSummary } from "@repo/models";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { BranchRepository } from "../../domain/branch.repository";
import { PostulacionDuplicadaError } from "../../domain/errors/postulacion.errors";
import { BRANCH_REACTIVATED_EVENT } from "../../domain/events/branch-reactivated.event";
import { ReactivarRamaUseCase } from "./reactivar-rama.use-case";

const rama = (cambios: Partial<BranchSummary> = {}): BranchSummary => ({
  id: "b1",
  company: "Acme",
  role: "Backend",
  status: "Rechazado",
  appliedDate: "2026-12-01",
  lastUpdated: "2026-12-10",
  postulante: { usuarioId: "u1", nombre: "Juana Paz", email: "juana@mail.test" },
  responsable: { usuarioId: "r1", nombre: "Ana Ruiz", email: "ana@acme.test" },
  archived: true,
  ...cambios,
});

function setup(actual: BranchSummary | null = rama(), reactivar = vi.fn().mockResolvedValue({ id: "h9" })) {
  const reactivada = rama({ archived: false });
  const repo = { buscarResumen: vi.fn().mockResolvedValueOnce(actual).mockResolvedValue(reactivada), reactivar };
  const eventEmitter = { emit: vi.fn() };
  const useCase = new ReactivarRamaUseCase(repo as unknown as BranchRepository, makeLogger(), eventEmitter as unknown as EventEmitter2);

  return { repo, eventEmitter, useCase, reactivada };
}

describe("ReactivarRamaUseCase", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-22T15:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("records the reactivation with the status the branch kept, and answers it as it is now", async () => {
    const { repo, useCase, reactivada } = setup();

    const result = await useCase.execute("b1", "admin");

    expect(repo.reactivar).toHaveBeenCalledWith("b1", "admin", { tipo: "Reactivación", date: "2026-12-22", status: "Rechazado" });
    expect(result).toBe(reactivada);
  });

  it.each([
    ["a published branch", rama(), "r1"],
    ["an external branch", rama({ responsable: null }), null],
  ])("emits branch.reactivated for %s, after persisting", async (_caso, actual, recruiterUsuarioId) => {
    const { repo, eventEmitter, useCase } = setup(actual);

    await useCase.execute("b1", "admin");

    expect(eventEmitter.emit).toHaveBeenCalledWith(BRANCH_REACTIVATED_EVENT, { branchId: "b1", hitoId: "h9", autorId: "admin", usuarioId: "u1", recruiterUsuarioId });
    expect(repo.reactivar.mock.invocationCallOrder[0]).toBeLessThan(eventEmitter.emit.mock.invocationCallOrder[0] ?? 0);
  });

  it("refuses an active branch, with its code", async () => {
    const { repo, eventEmitter, useCase } = setup(rama({ archived: false }));

    await expect(useCase.execute("b1", "admin")).rejects.toMatchObject({ codigo: "POSTULACION_ACTIVA" });
    expect(repo.reactivar).not.toHaveBeenCalled();
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });

  it("lets the refusal of a second active branch on the same vacancy through, without an event", async () => {
    const { eventEmitter, useCase } = setup(rama(), vi.fn().mockRejectedValue(new PostulacionDuplicadaError("b2")));

    await expect(useCase.execute("b1", "admin")).rejects.toMatchObject({ codigo: "YA_POSTULADO", detalle: { ramaId: "b2" } });
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });

  it("returns null without an event when no branch has the id", async () => {
    const { eventEmitter, useCase } = setup(null, vi.fn());

    expect(await useCase.execute("b1", "admin")).toBeNull();
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });

  it("refuses, and emits nothing, when someone else reactivated the branch first", async () => {
    const { eventEmitter, useCase } = setup(rama(), vi.fn().mockResolvedValue(null));

    await expect(useCase.execute("b1", "admin")).rejects.toMatchObject({ codigo: "POSTULACION_ACTIVA" });
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });
});
