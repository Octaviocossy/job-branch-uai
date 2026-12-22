import type { RecruiterResponsable } from "@repo/models";
import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { PersonaRepository } from "../../domain/persona.repository";
import { ActualizarMisDatosUseCase } from "./actualizar-mis-datos.use-case";

const DATOS: RecruiterResponsable = { usuarioId: "r1", nombre: "Grace Hopper", email: "grace@example.com" };

describe("ActualizarMisDatosUseCase", () => {
  it.each(["https://www.linkedin.com/in/grace", null])("stores %s as the caller's LinkedIn and answers the new details", async (linkedin) => {
    const actualizados = linkedin ? { ...DATOS, linkedin } : DATOS;
    const actualizarLinkedin = vi.fn().mockResolvedValue(actualizados);
    const repo = { actualizarLinkedin } as unknown as PersonaRepository;

    await expect(new ActualizarMisDatosUseCase(repo, makeLogger()).execute("r1", { linkedin })).resolves.toEqual(actualizados);
    expect(actualizarLinkedin).toHaveBeenCalledExactlyOnceWith("r1", linkedin);
  });

  it("answers null for an account that is not a Recruiter", async () => {
    const repo = { actualizarLinkedin: vi.fn().mockResolvedValue(null) } as unknown as PersonaRepository;

    await expect(new ActualizarMisDatosUseCase(repo, makeLogger()).execute("p1", { linkedin: null })).resolves.toBeNull();
  });
});
