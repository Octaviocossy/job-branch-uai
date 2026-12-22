import type { FollowupThresholds, Recordatorio } from "@repo/models";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { FollowupBranch, FollowupRepository } from "../../domain/followup.repository";
import { ListFollowupsUseCase } from "./list-followups.use-case";

const THRESHOLDS = { warn: 7, critical: 15 };

const rama = (overrides: Partial<FollowupBranch> = {}): FollowupBranch => ({
  ramaId: "rama-1",
  usuarioId: "p1",
  recruiterUsuarioId: null,
  company: "Mercado Libre",
  role: "Senior Frontend Engineer",
  status: "RRHH",
  lastUpdated: "2024-01-01",
  contacto: null,
  ...overrides,
});

const hecho = (ramaId: string, fechaVencimiento: string, diasInactividad: number): Recordatorio => ({
  id: "r1",
  ramaId,
  fechaVencimiento,
  diasInactividad,
  estado: "resuelto",
});

function setup(branches: FollowupBranch[], recordatorios: Recordatorio[] = [], thresholds: FollowupThresholds = THRESHOLDS) {
  const repo: FollowupRepository = {
    findActiveBranches: vi.fn().mockResolvedValue(branches),
    findAllActiveBranches: vi.fn(),
    findBranchById: vi.fn(),
    findRecordatorios: vi.fn().mockResolvedValue(new Map(recordatorios.map((recordatorio) => [recordatorio.ramaId, recordatorio]))),
    upsertRecordatorio: vi.fn(),
  };

  return { repo, useCase: new ListFollowupsUseCase(repo, thresholds, makeLogger()) };
}

describe("ListFollowupsUseCase", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2024-01-20T11:00:00Z") });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("lists the branches the caller works on, the longest wait first, each with its urgency and contact", async () => {
    const contacto = { rol: "recruiter" as const, nombre: "Laura García" };
    const { repo, useCase } = setup([
      rama({ ramaId: "ok", lastUpdated: "2024-01-19" }),
      rama({ ramaId: "warn", lastUpdated: "2024-01-12" }),
      rama({ ramaId: "critical", lastUpdated: "2024-01-01", contacto }),
    ]);

    const result = await useCase.execute("p1");

    expect(repo.findActiveBranches).toHaveBeenCalledExactlyOnceWith("p1");
    expect(repo.findRecordatorios).toHaveBeenCalledExactlyOnceWith(["ok", "warn", "critical"]);
    expect(result.items.map(({ ramaId, daysSince, urgency }) => [ramaId, daysSince, urgency])).toEqual([
      ["critical", 19, "critical"],
      ["warn", 8, "warn"],
      ["ok", 1, "ok"],
    ]);
    expect(result.items[0]?.contacto).toEqual(contacto);
    expect(result.items[1]?.contacto).toBeNull();
    expect(result.summary).toEqual({ critical: 1, warn: 1, ok: 1 });
  });

  it("writes nothing, not even for a branch that has waited past the thresholds", async () => {
    const { repo, useCase } = setup([rama({ lastUpdated: "2023-01-01" })]);

    await useCase.execute("p1");

    expect(repo.upsertRecordatorio).not.toHaveBeenCalled();
  });

  it("applies the configured thresholds and answers with them", async () => {
    const { useCase } = setup([rama({ lastUpdated: "2024-01-12" })], [], { warn: 3, critical: 8 });

    const result = await useCase.execute("p1");

    expect(result.items[0]?.urgency).toBe("critical");
    expect(result.thresholds).toEqual({ warn: 3, critical: 8 });
  });

  it("leaves out a branch for one warning period after it was marked as followed up", async () => {
    const { useCase } = setup([rama()], [hecho("rama-1", "2024-01-14", 13)]);

    const result = await useCase.execute("p1");

    expect(result.items).toEqual([]);
    expect(result.summary).toEqual({ critical: 0, warn: 0, ok: 0 });
  });

  it.each([
    ["once that period is over", "2024-01-01", hecho("rama-1", "2024-01-13", 12)],
    ["as soon as a Hito is recorded after it", "2024-01-15", hecho("rama-1", "2024-01-14", 13)],
  ])("lists it again %s", async (_caso, lastUpdated, recordatorio) => {
    const { useCase } = setup([rama({ lastUpdated })], [recordatorio]);

    const result = await useCase.execute("p1");

    expect(result.items).toHaveLength(1);
  });
});
