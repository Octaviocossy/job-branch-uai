import type { Feedback } from "@repo/models";
import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { BranchRepository } from "../../domain/branch.repository";
import { GetFeedbackUseCase } from "./get-feedback.use-case";

const FEEDBACK: Feedback = {
  id: "f1",
  hitoId: "h1",
  fechaEntrevista: "2024-05-05",
  tipoEntrevista: "RRHH",
  scoreTecnico: 4,
  scoreCultura: 5,
  fortalezas: "Comunica bien.",
  debilidades: "Poca experiencia.",
  veredicto: "Avanza.",
  habilidadesFaltantes: [],
};

describe("GetFeedbackUseCase", () => {
  it.each([
    ["the Hito's Feedback", FEEDBACK],
    ["null when there is none the caller may read", null],
  ])("returns %s", async (_caso, encontrado) => {
    const repo = { findFeedback: vi.fn().mockResolvedValue(encontrado) } as unknown as BranchRepository;
    const useCase = new GetFeedbackUseCase(repo, makeLogger());

    expect(await useCase.execute("b1", "h1", "u1")).toBe(encontrado);
    expect(repo.findFeedback).toHaveBeenCalledWith("b1", "h1", "u1");
  });
});
