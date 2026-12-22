import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import { makeNotificacion, makeNotificacionRepository, makeOrigenRepository } from "../../../../../test/setup/notificaciones-doubles";
import type { ContextoSeguridad } from "../../../security/domain/contexto-seguridad";
import { AbrirNotificacionUseCase } from "./abrir-notificacion.use-case";
import { ArchivarNotificacionUseCase } from "./archivar-notificacion.use-case";
import { MarcarNoLeidaUseCase } from "./marcar-no-leida.use-case";

const con = (permitido: boolean) => ({ tienePermiso: () => permitido }) as unknown as ContextoSeguridad;

describe("AbrirNotificacionUseCase", () => {
  const abrir = (accesible: boolean, permitido: boolean) =>
    new AbrirNotificacionUseCase(
      makeNotificacionRepository({ buscar: vi.fn().mockResolvedValue(makeNotificacion({ estado: "Entregada" })) }),
      makeOrigenRepository({ esAccesiblePor: vi.fn().mockResolvedValue(accesible) }),
      makeLogger(),
    ).execute("notificacion-1", "postulante-1", con(permitido));

  it("marks it read and allows the way to its origin", async () => {
    await expect(abrir(true, true)).resolves.toMatchObject({ accesible: true, notificacion: { estado: "Leída" } });
  });

  it("leads a notice of an evaluation to it, for whoever may see evaluations and is a party to it", async () => {
    const origenes = makeOrigenRepository();
    const tienePermiso = vi.fn().mockReturnValue(true);
    const notificacion = makeNotificacion({ tipo: "EVALUACION_PENDIENTE", tipoOrigen: "Evaluacion", idOrigen: "evaluacion-1" });
    const useCase = new AbrirNotificacionUseCase(makeNotificacionRepository({ buscar: vi.fn().mockResolvedValue(notificacion) }), origenes, makeLogger());

    await expect(useCase.execute("notificacion-1", "postulante-1", { tienePermiso } as unknown as ContextoSeguridad)).resolves.toMatchObject({ accesible: true });
    expect(tienePermiso).toHaveBeenCalledWith("evaluacion.view");
    expect(origenes.esAccesiblePor).toHaveBeenCalledWith("postulante-1", "Evaluacion", "evaluacion-1");
  });

  it.each([
    ["the origin is not available", false, true],
    ["the role lost the permission to see it", true, false],
  ])("still marks it read, but closes the way, when %s", async (_caso, accesible, permitido) => {
    await expect(abrir(accesible, permitido)).resolves.toMatchObject({ accesible: false, notificacion: { estado: "Leída" } });
  });
});

describe("a notification that is not the caller's", () => {
  it("is not found by any action", async () => {
    const repo = makeNotificacionRepository();

    await expect(new AbrirNotificacionUseCase(repo, makeOrigenRepository(), makeLogger()).execute("n", "x", con(true))).resolves.toBeNull();
    await expect(new MarcarNoLeidaUseCase(repo, makeLogger()).execute("n", "x")).resolves.toBeNull();
    await expect(new ArchivarNotificacionUseCase(repo, makeLogger()).execute("n", "x")).resolves.toBeNull();
    expect(repo.guardar).not.toHaveBeenCalled();
  });
});
