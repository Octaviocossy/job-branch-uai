import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import { makeNotificacionRepository, makePreferenciaRepository, NUEVA_NOTIFICACION } from "../../../../../test/setup/notificaciones-doubles";
import type { ServicioNotificaciones } from "../servicio-notificaciones";
import { EmitirNotificacionUseCase } from "./emitir-notificacion.use-case";

function setup({ rol = "postulante", habilitada = true, nueva = true }: { rol?: "postulante" | "recruiter" | "administrador" | null; habilitada?: boolean; nueva?: boolean } = {}) {
  const repo = makeNotificacionRepository({ agregar: vi.fn().mockResolvedValue(nueva) });
  const preferencias = makePreferenciaRepository({
    buscarRol: vi.fn().mockResolvedValue(rol),
    listar: vi.fn().mockResolvedValue([{ tipo: "NUEVA_VACANTE", habilitada, recibirEmail: false, obligatoria: false }]),
  });
  const servicio = { despachar: vi.fn().mockResolvedValue(undefined) } as unknown as ServicioNotificaciones;

  return { repo, servicio, useCase: new EmitirNotificacionUseCase(repo, preferencias, servicio, makeLogger()) };
}

describe("EmitirNotificacionUseCase", () => {
  it("stores and dispatches the notification", async () => {
    const { repo, servicio, useCase } = setup();

    await expect(useCase.execute(NUEVA_NOTIFICACION)).resolves.toBe("emitida");
    expect(repo.agregar).toHaveBeenCalledOnce();
    expect(servicio.despachar).toHaveBeenCalledOnce();
  });

  it.each([
    ["the recipient turned the tipo off", { habilitada: false }],
    ["the role does not receive the tipo", { rol: "recruiter" as const }],
    ["the recipient is an Administrador", { rol: "administrador" as const }],
    ["the recipient has no Persona", { rol: null }],
  ])("emits nothing when %s", async (_caso, opciones) => {
    const { repo, useCase } = setup(opciones);

    await expect(useCase.execute(NUEVA_NOTIFICACION)).resolves.toBe("omitida");
    expect(repo.agregar).not.toHaveBeenCalled();
  });

  it("does not dispatch the same event twice", async () => {
    const { servicio, useCase } = setup({ nueva: false });

    await expect(useCase.execute(NUEVA_NOTIFICACION)).resolves.toBe("duplicada");
    expect(servicio.despachar).not.toHaveBeenCalled();
  });
});
