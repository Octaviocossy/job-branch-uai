import type { EventEmitter2 } from "@nestjs/event-emitter";
import type { CreateRecordatorioInput } from "@repo/models";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import { RECORDATORIO_PENDIENTE_EVENT } from "../../domain/events/recordatorio-pendiente.event";
import type { FollowupBranch, FollowupRepository } from "../../domain/followup.repository";
import { GenerarRecordatoriosDiariosUseCase } from "./generar-recordatorios-diarios.use-case";

const rama = (lastUpdated: string): FollowupBranch => ({
  ramaId: "rama-1",
  usuarioId: "p1",
  recruiterUsuarioId: "r1",
  company: "Acme",
  role: "Backend",
  status: "Enviado",
  lastUpdated,
});

function setup(branch: FollowupBranch, recordatorio: CreateRecordatorioInput | null = null) {
  const repo: FollowupRepository = {
    findActiveBranches: vi.fn(),
    findAllActiveBranches: vi.fn().mockResolvedValue([branch]),
    findBranchById: vi.fn(),
    findRecordatorioByRamaId: vi.fn().mockResolvedValue(recordatorio),
    upsertRecordatorio: vi.fn(async (input) => ({ id: "rec-1", ...input })),
  };
  const emitter = { emit: vi.fn() } as unknown as EventEmitter2;

  return { repo, emitter, useCase: new GenerarRecordatoriosDiariosUseCase(repo, makeLogger(), emitter) };
}

describe("GenerarRecordatoriosDiariosUseCase", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-12-21T11:00:00Z") });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("creates and announces the reminder of a branch without activity for a week", async () => {
    const { repo, emitter, useCase } = setup(rama("2026-12-14"));

    await useCase.execute();

    expect(repo.upsertRecordatorio).toHaveBeenCalledOnce();
    expect(emitter.emit).toHaveBeenCalledExactlyOnceWith(RECORDATORIO_PENDIENTE_EVENT, {
      ramaId: "rama-1",
      usuarioId: "p1",
      recruiterUsuarioId: "r1",
      lastUpdated: "2026-12-14",
      diasInactividad: 7,
    });
  });

  it("announces nothing for a branch updated since, even with an old reminder still pending", async () => {
    const { emitter, useCase } = setup(rama("2026-12-15"), { ramaId: "rama-1", fechaVencimiento: "2026-12-01", diasInactividad: 9, estado: "pendiente" });

    await useCase.execute();

    expect(emitter.emit).not.toHaveBeenCalled();
  });

  it("announces nothing for a reminder already resolved for that inactivity", async () => {
    const { repo, emitter, useCase } = setup(rama("2026-12-14"), { ramaId: "rama-1", fechaVencimiento: "2026-12-21", diasInactividad: 7, estado: "resuelto" });

    await useCase.execute();

    expect(repo.upsertRecordatorio).not.toHaveBeenCalled();
    expect(emitter.emit).not.toHaveBeenCalled();
  });
});
