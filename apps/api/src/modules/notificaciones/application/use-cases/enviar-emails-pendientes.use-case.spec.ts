import type { ConfigService } from "@nestjs/config";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import { makeNotificacion, makeNotificacionRepository, makeOrigenRepository } from "../../../../../test/setup/notificaciones-doubles";
import type { Env } from "../../../../config/env.validation";
import type { NotificacionProps } from "../../domain/notificacion";
import { EnviarEmailsPendientesUseCase } from "./enviar-emails-pendientes.use-case";

const AHORA = new Date("2026-12-21T12:00:00Z");

function setup({ intentos = 0, falla = false, mensajeLeido = false, datos = {} as Partial<NotificacionProps> } = {}) {
  const notificacion = makeNotificacion({ estado: "Entregada", ...datos });
  const repo = makeNotificacionRepository({ listarEmailsPendientes: vi.fn().mockResolvedValue([{ notificacion, destinatario: "ana@example.com", intentos }]) });
  const enviar = falla ? vi.fn().mockRejectedValue(new Error("550 ana@example.com rejected")) : vi.fn().mockResolvedValue(undefined);
  const logger = makeLogger();
  const config = { get: () => "http://localhost:3000" } as unknown as ConfigService<Env, true>;
  const origenes = makeOrigenRepository({ mensajeLeido: vi.fn().mockResolvedValue(mensajeLeido) });

  return { repo, enviar, logger, notificacion, useCase: new EnviarEmailsPendientesUseCase(repo, origenes, { enviar }, config, logger) };
}

describe("EnviarEmailsPendientesUseCase", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: AHORA });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("sends the copy with a link to the inbox", async () => {
    const { repo, enviar, useCase } = setup();

    await useCase.execute();

    expect(enviar).toHaveBeenCalledWith(expect.objectContaining({ destinatario: "ana@example.com", texto: expect.stringContaining("http://localhost:3000/notificaciones") }));
    expect(repo.registrarEmail).toHaveBeenCalledWith("notificacion-1", { estado: "Enviado", intentos: 1, proximoEnvio: null });
  });

  it.each([
    [0, { estado: "Pendiente", intentos: 1, proximoEnvio: new Date("2026-12-21T12:01:00Z") }],
    [1, { estado: "Pendiente", intentos: 2, proximoEnvio: new Date("2026-12-21T12:05:00Z") }],
    [2, { estado: "Fallido", intentos: 3, proximoEnvio: null }],
  ])("after %i earlier failures, a failure is recorded and the inbox left alone", async (intentos, esperado) => {
    const { repo, logger, notificacion, useCase } = setup({ intentos, falla: true });

    await useCase.execute();

    expect(repo.registrarEmail).toHaveBeenCalledExactlyOnceWith("notificacion-1", esperado);
    expect(notificacion.datos.estado).toBe("Entregada");
    expect(repo.guardar).not.toHaveBeenCalled();
    expect(JSON.stringify(vi.mocked(logger.warn).mock.calls)).not.toContain("ana@example.com");
  });

  it.each([
    ["the message was read in the chat", { mensajeLeido: true, datos: { tipo: "MENSAJE_RECIBIDO" as const } }],
    ["the notification was read", { datos: { tipo: "MENSAJE_RECIBIDO" as const, estado: "Leída" as const } }],
  ])("skips a message's email when %s", async (_caso, opciones) => {
    const { repo, enviar, useCase } = setup(opciones);

    await useCase.execute();

    expect(enviar).not.toHaveBeenCalled();
    expect(repo.registrarEmail).toHaveBeenCalledWith("notificacion-1", { estado: "Omitido", intentos: 0, proximoEnvio: null });
  });
});
