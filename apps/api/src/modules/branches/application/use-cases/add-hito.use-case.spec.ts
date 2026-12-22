import type { EventEmitter2 } from "@nestjs/event-emitter";
import type { Application, CreateHitoInput, Hito } from "@repo/models";
import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { BranchRepository } from "../../domain/branch.repository";
import { HITO_CREATED_EVENT } from "../../domain/events/hito-created.event";
import { AddHitoUseCase } from "./add-hito.use-case";

function makeHito(overrides: Partial<Hito> = {}): Hito {
  return {
    id: "h1",
    ramaId: "b1",
    tipo: "Postulación",
    date: "2024-05-01",
    status: "Enviado",
    registradoEn: "2024-05-01T12:00:00.000Z",
    emisor: { usuarioId: "u1", nombre: "Ana Pérez" },
    tieneFeedback: false,
    ...overrides,
  };
}

function makeBranch(overrides: Partial<Application> = {}): Application {
  return {
    id: "b1",
    vacanteId: "v1",
    company: "Acme",
    role: "Backend Engineer",
    status: "Enviado",
    cvVersion: "v1.0",
    cvVersionId: "cv1",
    appliedDate: "2024-05-01",
    lastUpdated: "2024-05-01",
    postulante: { usuarioId: "u1", nombre: "Ana Pérez", email: "ana@example.com" },
    responsable: null,
    puedeGestionar: true,
    techStack: [],
    archived: false,
    timeline: [makeHito()],
    ...overrides,
  };
}

function setup(branch: Application | null, addHito = vi.fn()) {
  const repo = { findById: vi.fn().mockResolvedValue(branch), addHito } as unknown as BranchRepository;
  const eventEmitter = { emit: vi.fn() } as unknown as EventEmitter2;

  return { repo, eventEmitter, useCase: new AddHitoUseCase(repo, makeLogger(), eventEmitter) };
}

const persisted = (application: Application, hito: Hito) => vi.fn().mockResolvedValue({ application, hito, usuarioId: "u1", recruiterUsuarioId: "r1" });

const RRHH: CreateHitoInput = { tipo: "RRHH", date: "2024-05-05" };

describe("AddHitoUseCase", () => {
  it.each([
    ["does not reach the caller", null],
    ["is not theirs to work on", makeBranch({ puedeGestionar: false })],
  ])("returns null when the branch %s", async (_caso, branch) => {
    const { repo, useCase } = setup(branch);

    expect(await useCase.execute("b1", "u1", RRHH)).toBeNull();
    expect(repo.addHito).not.toHaveBeenCalled();
  });

  it.each([
    ["an archived branch", { archived: true }, "POSTULACION_ARCHIVADA"],
    ["an archived branch that had also ended", { archived: true, status: "Rechazado" as const }, "POSTULACION_ARCHIVADA"],
    ["a branch with an offer", { status: "Oferta" as const }, "POSTULACION_FINALIZADA"],
    ["a rejected branch", { status: "Rechazado" as const }, "POSTULACION_FINALIZADA"],
  ])("refuses a Hito on %s with its code", async (_caso, cambios, codigo) => {
    const { repo, eventEmitter, useCase } = setup(makeBranch(cambios));

    await expect(useCase.execute("b1", "u1", RRHH)).rejects.toMatchObject({ codigo });
    expect(repo.addHito).not.toHaveBeenCalled();
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });

  it.each([
    ["RRHH", "RRHH"],
    ["Entrevista Técnica", "Entrevista Técnica"],
    ["Oferta", "Oferta"],
    ["Candidato Rechazado", "Rechazado"],
  ] as const)("moves a %s Hito's branch to %s", async (tipo, status) => {
    const addHito = persisted(makeBranch({ status }), makeHito({ id: "h2", tipo, status }));
    const { useCase } = setup(makeBranch(), addHito);

    await useCase.execute("b1", "u1", { tipo, date: "2024-05-05", observaciones: "Detalle" });

    expect(addHito).toHaveBeenCalledWith("b1", "u1", { tipo, date: "2024-05-05", observaciones: "Detalle", status, daysInStage: 4 });
  });

  it("returns the branch and emits hito.created with the exact created hito", async () => {
    const newHito = makeHito({ id: "h2", tipo: "RRHH", date: "2024-05-05", status: "RRHH", daysInStage: 4 });
    const updated = makeBranch({ status: "RRHH", timeline: [makeHito(), newHito] });
    const { eventEmitter, useCase } = setup(makeBranch(), persisted(updated, newHito));

    const result = await useCase.execute("b1", "u1", RRHH);

    expect(result).toBe(updated);
    expect(eventEmitter.emit).toHaveBeenCalledWith(HITO_CREATED_EVENT, {
      branchId: "b1",
      hito: newHito,
      autorId: "u1",
      estadoAnterior: "Enviado",
      usuarioId: "u1",
      recruiterUsuarioId: "r1",
    });
  });

  it("says the branch was archived when that happened between the read and the write", async () => {
    const { repo, eventEmitter, useCase } = setup(makeBranch(), vi.fn().mockResolvedValue(null));
    vi.mocked(repo.findById)
      .mockResolvedValueOnce(makeBranch())
      .mockResolvedValue({ ...makeBranch(), archived: true });

    await expect(useCase.execute("b1", "u1", RRHH)).rejects.toMatchObject({ codigo: "POSTULACION_ARCHIVADA" });
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });

  it("returns null and skips the event when the repository can't apply the hito", async () => {
    const { eventEmitter, useCase } = setup(makeBranch(), vi.fn().mockResolvedValue(null));

    expect(await useCase.execute("b1", "u1", RRHH)).toBeNull();
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });
});
