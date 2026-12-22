import type { Application, CreateFeedbackInput, Feedback, Hito, HitoTipo } from "@repo/models";
import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { BranchRepository } from "../../domain/branch.repository";
import { FeedbackExistenteError } from "../../domain/errors/postulacion.errors";
import { AddFeedbackUseCase } from "./add-feedback.use-case";

const INPUT: CreateFeedbackInput = {
  scoreTecnico: 4,
  scoreCultura: 5,
  fortalezas: "Buen dominio de React.",
  debilidades: "Falta Java.",
  veredicto: "Avanza.",
  habilidadesFaltantes: ["Kubernetes"],
};

function makeHito(tipo: HitoTipo): Hito {
  return {
    id: "h1",
    ramaId: "b1",
    tipo,
    date: "2024-05-05",
    status: "RRHH",
    registradoEn: "2024-05-06T12:00:00.000Z",
    emisor: { usuarioId: "u1", nombre: "Ana Pérez" },
    tieneFeedback: false,
  };
}

function makeBranch(overrides: Partial<Application> = {}, tipo: HitoTipo = "Entrevista Técnica"): Application {
  return {
    id: "b1",
    vacanteId: "v1",
    company: "Acme",
    role: "Backend Engineer",
    status: "Entrevista Técnica",
    cvVersion: "v1.0",
    cvVersionId: "cv1",
    appliedDate: "2024-05-01",
    lastUpdated: "2024-05-05",
    postulante: { usuarioId: "u1", nombre: "Ana Pérez", email: "ana@example.com" },
    responsable: null,
    puedeGestionar: true,
    techStack: [],
    archived: false,
    timeline: [makeHito(tipo)],
    ...overrides,
  };
}

function setup(branch: Application | null, addFeedback = vi.fn()) {
  const repo = { findById: vi.fn().mockResolvedValue(branch), addFeedback } as unknown as BranchRepository;

  return { repo, useCase: new AddFeedbackUseCase(repo, makeLogger()) };
}

const guardado: Feedback = { id: "f1", hitoId: "h1", fechaEntrevista: "2024-05-05", tipoEntrevista: "Entrevista Técnica", ...INPUT };

describe("AddFeedbackUseCase", () => {
  it.each(["RRHH", "Entrevista Técnica"] as const)("saves a Feedback on a %s Hito with the Hito's date and type", async (tipo) => {
    const addFeedback = vi.fn().mockResolvedValue(guardado);
    const { useCase } = setup(makeBranch({}, tipo), addFeedback);

    expect(await useCase.execute("b1", "h1", "u1", INPUT)).toBe(guardado);
    expect(addFeedback).toHaveBeenCalledWith("b1", "h1", "u1", { ...INPUT, fechaEntrevista: "2024-05-05", tipoEntrevista: tipo });
  });

  it.each(["Oferta", "Rechazado"] as const)("takes it once the process ended in %s: a post-mortem is often written afterwards", async (status) => {
    const addFeedback = vi.fn().mockResolvedValue(guardado);
    const { useCase } = setup(makeBranch({ status }), addFeedback);

    expect(await useCase.execute("b1", "h1", "u1", INPUT)).toBe(guardado);
  });

  it.each([
    ["does not reach the caller", null],
    ["is not theirs to work on", makeBranch({ puedeGestionar: false })],
    ["does not have the Hito", makeBranch({ timeline: [] })],
  ])("returns null when the branch %s", async (_caso, branch) => {
    const { repo, useCase } = setup(branch);

    expect(await useCase.execute("b1", "h1", "u1", INPUT)).toBeNull();
    expect(repo.addFeedback).not.toHaveBeenCalled();
  });

  it("refuses it on an archived branch with its code", async () => {
    const { repo, useCase } = setup(makeBranch({ archived: true }));

    await expect(useCase.execute("b1", "h1", "u1", INPUT)).rejects.toMatchObject({ codigo: "POSTULACION_ARCHIVADA" });
    expect(repo.addFeedback).not.toHaveBeenCalled();
  });

  it.each([
    "Postulación",
    "Oferta",
    "Candidato Rechazado",
    "Archivo",
    "Asignación de responsable",
    "Reactivación",
  ] as const)("refuses it on a %s Hito with its code", async (tipo) => {
    const { repo, useCase } = setup(makeBranch({}, tipo));

    await expect(useCase.execute("b1", "h1", "u1", INPUT)).rejects.toMatchObject({ codigo: "HITO_NO_EVALUABLE" });
    expect(repo.addFeedback).not.toHaveBeenCalled();
  });

  it("lets the refusal of a second Feedback through", async () => {
    const { useCase } = setup(makeBranch(), vi.fn().mockRejectedValue(new FeedbackExistenteError()));

    await expect(useCase.execute("b1", "h1", "u1", INPUT)).rejects.toMatchObject({ codigo: "FEEDBACK_EXISTENTE" });
  });

  it("says the branch was archived when that happened between the read and the write", async () => {
    const { repo, useCase } = setup(makeBranch(), vi.fn().mockResolvedValue(null));
    vi.mocked(repo.findById)
      .mockResolvedValueOnce(makeBranch())
      .mockResolvedValue(makeBranch({ archived: true }));

    await expect(useCase.execute("b1", "h1", "u1", INPUT)).rejects.toMatchObject({ codigo: "POSTULACION_ARCHIVADA" });
  });
});
