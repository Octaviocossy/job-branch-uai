import type { PreferenciaNotificacion } from "@repo/models";
import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../test/setup/doubles";
import { makeNotificacion, makeNotificacionRepository, makeOrigenRepository } from "../../../../test/setup/notificaciones-doubles";
import type { CanalTiempoReal } from "../domain/canales";
import { DEMORA_MENSAJE_MS, EstrategiaEmail } from "./estrategias/estrategia-email";
import { EstrategiaInApp } from "./estrategias/estrategia-in-app";
import { ServicioNotificaciones } from "./servicio-notificaciones";

const preferencia = (recibirEmail: boolean): PreferenciaNotificacion => ({ tipo: "CAMBIO_ESTADO_RAMA", habilitada: true, recibirEmail, obligatoria: false });

function setup({ vigente = true, avisar = vi.fn().mockResolvedValue(undefined) } = {}) {
  const repo = makeNotificacionRepository({ contarNoLeidas: vi.fn().mockResolvedValue(3) });
  const canal: CanalTiempoReal = { avisar };
  const origenes = makeOrigenRepository({ sigueVigente: vi.fn().mockResolvedValue(vigente) });

  return { repo, canal, servicio: new ServicioNotificaciones(repo, origenes, new EstrategiaInApp(repo, canal, makeLogger()), new EstrategiaEmail(repo)) };
}

describe("ServicioNotificaciones", () => {
  it("delivers in the app and tells the open tabs the unread count", async () => {
    const { repo, canal, servicio } = setup();
    const notificacion = makeNotificacion({ estado: "Pendiente" });

    await servicio.despachar(notificacion, preferencia(false));

    expect(notificacion.datos.estado).toBe("Entregada");
    expect(canal.avisar).toHaveBeenCalledWith("postulante-1", 3);
    expect(repo.registrarEmail).not.toHaveBeenCalled();
  });

  it("schedules the email before the delivery that takes it out of Pendiente", async () => {
    const { repo, servicio } = setup();

    await servicio.despachar(makeNotificacion({ estado: "Pendiente" }), preferencia(true));

    expect(repo.registrarEmail).toHaveBeenCalledWith("notificacion-1", expect.objectContaining({ estado: "Pendiente", intentos: 0 }));
    expect(vi.mocked(repo.registrarEmail).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(repo.guardar).mock.invocationCallOrder[0] ?? 0);
  });

  it("holds the email of a chat message back", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-21T12:00:00Z") });
    const { repo, servicio } = setup();

    await servicio.despachar(makeNotificacion({ estado: "Pendiente", tipo: "MENSAJE_RECIBIDO" }), preferencia(true));

    expect(repo.registrarEmail).toHaveBeenCalledWith("notificacion-1", expect.objectContaining({ proximoEnvio: new Date(Date.now() + DEMORA_MENSAJE_MS) }));
    vi.useRealTimers();
  });

  it("cancels it, through no channel, when its origin is no longer there", async () => {
    const { repo, canal, servicio } = setup({ vigente: false });
    const notificacion = makeNotificacion({ estado: "Pendiente" });

    await servicio.despachar(notificacion, preferencia(true));

    expect(notificacion.datos.estado).toBe("Cancelada");
    expect(repo.registrarEmail).not.toHaveBeenCalled();
    expect(canal.avisar).not.toHaveBeenCalled();
  });

  it("stays delivered when the socket fails", async () => {
    const { servicio } = setup({ avisar: vi.fn().mockRejectedValue(new Error("socket down")) });
    const notificacion = makeNotificacion({ estado: "Pendiente" });

    await servicio.despachar(notificacion, preferencia(false));

    expect(notificacion.datos.estado).toBe("Entregada");
  });
});
