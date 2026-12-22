import type { PostulanteConPerfil } from "@repo/models";
import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { PersonaRepository } from "../../domain/persona.repository";
import { ListarPostulantesUseCase } from "./listar-postulantes.use-case";

describe("ListarPostulantesUseCase", () => {
  it("wraps what the repository lists", async () => {
    const candidata: PostulanteConPerfil = {
      usuarioId: "p1",
      nombre: "Ana Pérez",
      perfil: { nombre: "v2.0 — Frontend", enfoque: "Frontend", tecnologias: ["React"] },
    };
    const repo = { listarPostulantesConPerfil: vi.fn().mockResolvedValue([candidata]) } as unknown as PersonaRepository;

    await expect(new ListarPostulantesUseCase(repo, makeLogger()).execute()).resolves.toEqual({ items: [candidata] });
  });
});
