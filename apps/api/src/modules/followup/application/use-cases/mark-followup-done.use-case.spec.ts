import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { FollowupBranch, FollowupRepository } from "../../domain/followup.repository";
import { MarkFollowupDoneUseCase } from "./mark-followup-done.use-case";

const EXTERNA: FollowupBranch = {
  ramaId: "rama-1",
  usuarioId: "p1",
  recruiterUsuarioId: null,
  company: "Mercado Libre",
  role: "Senior Frontend Engineer",
  status: "RRHH",
  lastUpdated: "2024-01-01",
  contacto: null,
};

const PUBLICADA: FollowupBranch = { ...EXTERNA, recruiterUsuarioId: "r1" };

function setup(branch: FollowupBranch | null) {
  const repo: FollowupRepository = {
    findActiveBranches: vi.fn(),
    findAllActiveBranches: vi.fn(),
    findBranchById: vi.fn().mockResolvedValue(branch),
    findRecordatorios: vi.fn(),
    upsertRecordatorio: vi.fn(async (input) => ({ id: "rec-1", ...input })),
  };

  return { repo, useCase: new MarkFollowupDoneUseCase(repo, makeLogger()) };
}

describe("MarkFollowupDoneUseCase", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2024-01-20T11:00:00Z") });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ["the Postulante of an external branch", EXTERNA, "p1"],
    ["the responsible Recruiter of a published branch", PUBLICADA, "r1"],
  ])("resolves the reminder for %s, with today and the days it had waited", async (_quien, branch, usuarioId) => {
    const { repo, useCase } = setup(branch);

    const result = await useCase.execute(usuarioId, "rama-1");

    const resuelto = { ramaId: "rama-1", fechaVencimiento: "2024-01-20", diasInactividad: 19, estado: "resuelto" };
    expect(repo.upsertRecordatorio).toHaveBeenCalledExactlyOnceWith(resuelto);
    expect(result).toEqual({ id: "rec-1", ...resuelto });
  });

  it.each([
    ["the Postulante of a published branch", PUBLICADA, "p1"],
    ["a stranger to an external branch", EXTERNA, "r1"],
    ["a Recruiter who is not the responsible one", PUBLICADA, "r2"],
    ["a branch that does not exist", null, "p1"],
  ])("returns null and writes nothing for %s", async (_quien, branch, usuarioId) => {
    const { repo, useCase } = setup(branch);

    await expect(useCase.execute(usuarioId, "rama-1")).resolves.toBeNull();
    expect(repo.upsertRecordatorio).not.toHaveBeenCalled();
  });
});
