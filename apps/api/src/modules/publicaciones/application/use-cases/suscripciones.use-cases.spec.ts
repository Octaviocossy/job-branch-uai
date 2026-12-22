import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import { makeSuscripcion, makeSuscripcionRepository } from "../../../../../test/setup/publicaciones-doubles";
import { LimiteSuscripcionesError, SuscripcionDuplicadaError, SuscripcionNoEncontradaError } from "../../domain/errors/publicaciones.errors";
import { ActivarSuscripcionUseCase } from "./activar-suscripcion.use-case";
import { ActualizarSuscripcionUseCase } from "./actualizar-suscripcion.use-case";
import { CrearSuscripcionUseCase } from "./crear-suscripcion.use-case";
import { EliminarSuscripcionUseCase } from "./eliminar-suscripcion.use-case";
import { ListarSuscripcionesUseCase } from "./listar-suscripciones.use-case";
import { PausarSuscripcionUseCase } from "./pausar-suscripcion.use-case";

const criterios = { tecnologias: ["Go" as const], modalidad: null, seniority: null };

describe("CrearSuscripcionUseCase", () => {
  it("creates an active alert", async () => {
    const creada = await new CrearSuscripcionUseCase(makeSuscripcionRepository([]), makeLogger()).execute("u1", criterios);

    expect(creada).toMatchObject({ usuarioId: "u1", estado: "Activa", tecnologias: ["Go"] });
  });

  it("rejects a duplicate of an existing alert", async () => {
    const repo = makeSuscripcionRepository([makeSuscripcion({ tecnologias: ["Go"] })]);

    await expect(new CrearSuscripcionUseCase(repo, makeLogger()).execute("u1", criterios)).rejects.toThrow(SuscripcionDuplicadaError);
  });
});

describe("ActualizarSuscripcionUseCase", () => {
  it("does not find an alert that is not the caller's", async () => {
    await expect(new ActualizarSuscripcionUseCase(makeSuscripcionRepository([]), makeLogger()).execute("ajena", "u1", criterios)).rejects.toThrow(SuscripcionNoEncontradaError);
  });
});

describe("PausarSuscripcionUseCase and ActivarSuscripcionUseCase", () => {
  it("toggle the alert", async () => {
    const repo = makeSuscripcionRepository([makeSuscripcion({ id: "s1" })]);

    await expect(new PausarSuscripcionUseCase(repo, makeLogger()).execute("s1", "u1")).resolves.toMatchObject({ estado: "Pausada" });
    await expect(new ActivarSuscripcionUseCase(repo, makeLogger()).execute("s1", "u1")).resolves.toMatchObject({ estado: "Activa" });
  });

  it("does not activate a sixth alert", async () => {
    const activas = (["React", "Vue", "Angular", "Java", "PHP"] as const).map((tecnologia, i) => makeSuscripcion({ id: `s${i}`, tecnologias: [tecnologia] }));
    const repo = makeSuscripcionRepository([...activas, makeSuscripcion({ id: "sexta", tecnologias: ["Go"], estado: "Pausada" })]);

    await expect(new ActivarSuscripcionUseCase(repo, makeLogger()).execute("sexta", "u1")).rejects.toThrow(LimiteSuscripcionesError);
  });
});

describe("EliminarSuscripcionUseCase", () => {
  it("reports an alert that does not exist", async () => {
    const repo = makeSuscripcionRepository([], { eliminar: vi.fn().mockResolvedValue(false) });

    await expect(new EliminarSuscripcionUseCase(repo, makeLogger()).execute("s1", "u1")).rejects.toThrow(SuscripcionNoEncontradaError);
  });
});

describe("ListarSuscripcionesUseCase", () => {
  it("counts the active alerts against the maximum", async () => {
    const repo = makeSuscripcionRepository([], {
      listar: vi.fn().mockResolvedValue([
        { suscripcion: makeSuscripcion({ id: "a" }), vacantesNotificadas: 4 },
        { suscripcion: makeSuscripcion({ id: "b", estado: "Pausada" }), vacantesNotificadas: 0 },
      ]),
    });

    const listado = await new ListarSuscripcionesUseCase(repo, makeLogger()).execute("u1");

    expect(listado).toMatchObject({ activas: 1, maximo: 5, items: [{ id: "a", vacantesNotificadas: 4 }, { id: "b" }] });
  });
});
