import type { RecruiterResponsable } from "@repo/models";
import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { PersonaRepository } from "../../domain/persona.repository";
import { VerMisDatosUseCase } from "./ver-mis-datos.use-case";

describe("VerMisDatosUseCase", () => {
  it.each<[string, RecruiterResponsable | null]>([
    ["the caller's details", { usuarioId: "r1", nombre: "Grace Hopper", email: "grace@example.com", linkedin: "https://www.linkedin.com/in/grace" }],
    ["nothing for an account that is not a Recruiter", null],
  ])("answers %s", async (_caso, datos) => {
    const buscarRecruiter = vi.fn().mockResolvedValue(datos);
    const repo = { buscarRecruiter } as unknown as PersonaRepository;

    await expect(new VerMisDatosUseCase(repo, makeLogger()).execute("r1")).resolves.toEqual(datos);
    expect(buscarRecruiter).toHaveBeenCalledExactlyOnceWith("r1");
  });
});
