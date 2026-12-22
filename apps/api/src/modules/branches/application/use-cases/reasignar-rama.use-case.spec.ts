import type { EventEmitter2 } from "@nestjs/event-emitter";
import type { BranchSummary, RecruiterResponsable } from "@repo/models";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { PersonaRepository } from "../../../persona/domain/persona.repository";
import type { BranchRepository } from "../../domain/branch.repository";
import { BRANCH_REASSIGNED_EVENT } from "../../domain/events/branch-reassigned.event";
import { ReasignarRamaUseCase } from "./reasignar-rama.use-case";

const ANA: RecruiterResponsable = { usuarioId: "r1", nombre: "Ana Ruiz", email: "ana@acme.test" };
const BRUNO: RecruiterResponsable = { usuarioId: "r2", nombre: "Bruno Sosa", email: "bruno@acme.test" };

const rama = (cambios: Partial<BranchSummary> = {}): BranchSummary => ({
  id: "b1",
  company: "Acme",
  role: "Backend",
  status: "RRHH",
  appliedDate: "2026-12-01",
  lastUpdated: "2026-12-10",
  postulante: { usuarioId: "u1", nombre: "Juana Paz", email: "juana@mail.test" },
  responsable: ANA,
  archived: false,
  ...cambios,
});

function setup({ actual = rama() as BranchSummary | null, nuevo = BRUNO as RecruiterResponsable | null, hito = { id: "h9" } as { id: string } | null } = {}) {
  const reasignada = rama({ responsable: BRUNO });
  const repo = {
    buscarResumen: vi.fn().mockResolvedValueOnce(actual).mockResolvedValue(reasignada),
    reasignar: vi.fn().mockResolvedValue(hito),
  };
  const personas = { buscarRecruiter: vi.fn().mockResolvedValue(nuevo) };
  const eventEmitter = { emit: vi.fn() };
  const useCase = new ReasignarRamaUseCase(repo as unknown as BranchRepository, personas as unknown as PersonaRepository, makeLogger(), eventEmitter as unknown as EventEmitter2);

  return { repo, personas, eventEmitter, useCase, reasignada };
}

describe("ReasignarRamaUseCase", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-22T15:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("records who it passed from and to, and answers the branch as it is now", async () => {
    const { repo, personas, useCase, reasignada } = setup();

    const result = await useCase.execute("b1", "admin", { recruiterId: "r2" });

    expect(personas.buscarRecruiter).toHaveBeenCalledWith("r2");
    expect(repo.reasignar).toHaveBeenCalledWith("b1", "r2", "admin", {
      tipo: "Asignación de responsable",
      date: "2026-12-22",
      status: "RRHH",
      observaciones: "De Ana Ruiz a Bruno Sosa",
    });
    expect(result).toBe(reasignada);
  });

  it("emits branch.reassigned with the new Recruiter, after persisting", async () => {
    const { repo, eventEmitter, useCase } = setup();

    await useCase.execute("b1", "admin", { recruiterId: "r2" });

    expect(eventEmitter.emit).toHaveBeenCalledWith(BRANCH_REASSIGNED_EVENT, {
      branchId: "b1",
      hitoId: "h9",
      autorId: "admin",
      usuarioId: "u1",
      recruiterUsuarioId: "r2",
      recruiterNombre: "Bruno Sosa",
    });
    expect(repo.reasignar.mock.invocationCallOrder[0]).toBeLessThan(eventEmitter.emit.mock.invocationCallOrder[0] ?? 0);
  });

  it.each([
    ["an external branch", { actual: rama({ responsable: null }) }, "POSTULACION_EXTERNA"],
    ["an archived branch", { actual: rama({ archived: true }) }, "POSTULACION_ARCHIVADA"],
    ["a person who is no Recruiter", { nuevo: null }, "RECRUITER_INVALIDO"],
    ["the Recruiter it already has", { nuevo: ANA }, "RECRUITER_SIN_CAMBIOS"],
  ])("refuses %s, with its code", async (_caso, estado, codigo) => {
    const { repo, eventEmitter, useCase } = setup(estado);

    await expect(useCase.execute("b1", "admin", { recruiterId: "r2" })).rejects.toMatchObject({ codigo });
    expect(repo.reasignar).not.toHaveBeenCalled();
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });

  it("returns null when no branch has the id", async () => {
    const { repo, eventEmitter, useCase } = setup({ actual: null });

    expect(await useCase.execute("b1", "admin", { recruiterId: "r2" })).toBeNull();
    expect(repo.reasignar).not.toHaveBeenCalled();
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });

  it("does not emit an event when the repository reassigned nothing", async () => {
    const { eventEmitter, useCase } = setup({ hito: null });

    expect(await useCase.execute("b1", "admin", { recruiterId: "r2" })).toBeNull();
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });
});
