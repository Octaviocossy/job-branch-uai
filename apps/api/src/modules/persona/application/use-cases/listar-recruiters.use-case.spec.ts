import type { RecruiterResponsable } from "@repo/models";
import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { PersonaRepository } from "../../domain/persona.repository";
import { ListarRecruitersUseCase } from "./listar-recruiters.use-case";

describe("ListarRecruitersUseCase", () => {
  it("wraps what the repository lists", async () => {
    const recruiter: RecruiterResponsable = { usuarioId: "r1", nombre: "Grace Hopper", email: "grace@example.com" };
    const repo = { listarRecruiters: vi.fn().mockResolvedValue([recruiter]) } as unknown as PersonaRepository;

    await expect(new ListarRecruitersUseCase(repo, makeLogger()).execute()).resolves.toEqual({ items: [recruiter] });
  });
});
