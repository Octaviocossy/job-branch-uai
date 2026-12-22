import { Inject, Injectable } from "@nestjs/common";
import type { PreferenciaNotificacion } from "@repo/models";
import type { Notificacion } from "../../domain/notificacion";
import { NOTIFICACION_REPOSITORY, type NotificacionRepository } from "../../domain/notificacion.repository";
import type { EstrategiaNotificacion } from "./estrategia-notificacion";

/** A chat message waits this long, so that reading it in the app spares the email. */
export const DEMORA_MENSAJE_MS = 15 * 60 * 1000;

/** The optional channel. It only schedules the copy: a slow mail server must delay neither the request nor the inbox. */
@Injectable()
export class EstrategiaEmail implements EstrategiaNotificacion {
  constructor(@Inject(NOTIFICACION_REPOSITORY) private readonly notificaciones: NotificacionRepository) {}

  aplica(preferencia: PreferenciaNotificacion): boolean {
    return preferencia.recibirEmail;
  }

  async entregar(notificacion: Notificacion): Promise<void> {
    const { id, tipo } = notificacion.datos;
    const demora = tipo === "MENSAJE_RECIBIDO" ? DEMORA_MENSAJE_MS : 0;

    await this.notificaciones.registrarEmail(id, { estado: "Pendiente", intentos: 0, proximoEnvio: new Date(Date.now() + demora) });
  }
}
