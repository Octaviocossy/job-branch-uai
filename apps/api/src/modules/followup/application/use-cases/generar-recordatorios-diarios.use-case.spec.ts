import type { EventEmitter2 } from "@nestjs/event-emitter";
import type { FollowupThresholds, Recordatorio } from "@repo/models";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import { RECORDATORIO_PENDIENTE_EVENT } from "../../domain/events/recordatorio-pendiente.event";
import type { FollowupBranch, FollowupRepository } from "../../domain/followup.repository";
import { GenerarRecordatoriosDiariosUseCase } from "./generar-recordatorios-diarios.use-case";

const rama = (lastUpdated: string, ramaId = "rama-1"): FollowupBranch => ({
  ramaId,
  usuarioId: "p1",
  recruiterUsuarioId: "r1",
  company: "Acme",
  role: "Backend",
  status: "Enviado",
  lastUpdated,
  contacto: null,
});

const recordatorio = (estado: Recordatorio["estado"], fechaVencimiento: string, diasInactividad: number): Recordatorio => ({
  id: "rec-1",
  ramaId: "rama-1",
  fechaVencimiento,
  diasInactividad,
  estado,
});

function setup(branches: FollowupBranch[], existente: Recordatorio | null = null, thresholds: FollowupThresholds = { warn: 7, critical: 15 }) {
  const repo: FollowupRepository = {
    findActiveBranches: vi.fn(),
    findAllActiveBranches: vi.fn().mockResolvedValue(branches),
    findBranchById: vi.fn(),
    findRecordatorios: vi.fn().mockResolvedValue(new Map(existente ? [[existente.ramaId, existente]] : [])),
    upsertRecordatorio: vi.fn(async (input) => ({ id: "rec-1", ...input })),
  };
  const emitter = { emit: vi.fn() } as unknown as EventEmitter2;
  const logger = makeLogger();

  return { repo, emitter, logger, useCase: new GenerarRecordatoriosDiariosUseCase(repo, thresholds, logger, emitter) };
}

describe("GenerarRecordatoriosDiariosUseCase", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-12-21T11:00:00Z") });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("creates and announces the reminder of a branch without activity for a week", async () => {
    const { repo, emitter, useCase } = setup([rama("2026-12-14")]);

    await useCase.execute();

    expect(repo.upsertRecordatorio).toHaveBeenCalledExactlyOnceWith({ ramaId: "rama-1", fechaVencimiento: "2026-12-21", diasInactividad: 7, estado: "pendiente" });
    expect(emitter.emit).toHaveBeenCalledExactlyOnceWith(RECORDATORIO_PENDIENTE_EVENT, {
      ramaId: "rama-1",
      usuarioId: "p1",
      recruiterUsuarioId: "r1",
      lastUpdated: "2026-12-14",
      diasInactividad: 7,
    });
  });

  it("announces a pending reminder again without writing it", async () => {
    const { repo, emitter, useCase } = setup([rama("2026-12-07")], recordatorio("pendiente", "2026-12-14", 7));

    await useCase.execute();

    expect(repo.upsertRecordatorio).not.toHaveBeenCalled();
    expect(emitter.emit).toHaveBeenCalledExactlyOnceWith(RECORDATORIO_PENDIENTE_EVENT, expect.objectContaining({ diasInactividad: 14 }));
  });

  it("announces nothing for a branch updated since, even with an old reminder still pending", async () => {
    const { emitter, useCase } = setup([rama("2026-12-15")], recordatorio("pendiente", "2026-12-01", 9));

    await useCase.execute();

    expect(emitter.emit).not.toHaveBeenCalled();
  });

  it("waits for the configured warning period", async () => {
    const { repo, emitter, useCase } = setup([rama("2026-12-14")], null, { warn: 8, critical: 15 });

    await useCase.execute();

    expect(repo.upsertRecordatorio).not.toHaveBeenCalled();
    expect(emitter.emit).not.toHaveBeenCalled();
  });

  // Waiting since the 6th and marked "Hecho" on the 14th, its 8th day.
  it.each([
    ["2026-12-14", 8, 0],
    ["2026-12-20", 14, 0],
    ["2026-12-21", 15, 1],
  ])("on %s, day %i of a wait resolved on day 8, raises %i reminder(s)", async (hoy, _dia, veces) => {
    vi.setSystemTime(new Date(`${hoy}T11:00:00Z`));
    const { repo, emitter, useCase } = setup([rama("2026-12-06")], recordatorio("resuelto", "2026-12-14", 8));

    await useCase.execute();

    expect(repo.upsertRecordatorio).toHaveBeenCalledTimes(veces);
    expect(emitter.emit).toHaveBeenCalledTimes(veces);
  });

  it("raises a reminder again for a Hito recorded after the last one was resolved", async () => {
    const { emitter, useCase } = setup([rama("2026-12-14")], recordatorio("resuelto", "2026-12-13", 10));

    await useCase.execute();

    expect(emitter.emit).toHaveBeenCalledOnce();
  });

  it("goes on with the next branches after one fails", async () => {
    const { repo, emitter, logger, useCase } = setup([rama("2026-12-01", "rota"), rama("2026-12-01", "sana")]);
    vi.mocked(repo.upsertRecordatorio).mockRejectedValueOnce(new Error("connection lost"));

    await useCase.execute();

    expect(logger.error).toHaveBeenCalledExactlyOnceWith("Failed to raise the reminder of branch id=rota", expect.any(Error));
    expect(emitter.emit).toHaveBeenCalledExactlyOnceWith(RECORDATORIO_PENDIENTE_EVENT, expect.objectContaining({ ramaId: "sana" }));
  });
});
