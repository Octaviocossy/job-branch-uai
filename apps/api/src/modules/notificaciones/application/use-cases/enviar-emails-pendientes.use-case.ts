import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "../../../../config/env.validation";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { ENVIADOR_EMAIL, type EnviadorEmail } from "../../domain/canales";
import { type EmailPendiente, NOTIFICACION_REPOSITORY, type NotificacionRepository } from "../../domain/notificacion.repository";
import { ORIGEN_NOTIFICACION_REPOSITORY, type OrigenNotificacionRepository } from "../../domain/origen-notificacion.repository";

const LOTE = 50;
/** Wait after the first and the second failure; the third is the last. */
const ESPERAS_MS = [60_000, 5 * 60_000];

/** Sends the email copies that are due. Whatever happens to them, the in-app notification is untouched. */
@Injectable()
export class EnviarEmailsPendientesUseCase {
  constructor(
    @Inject(NOTIFICACION_REPOSITORY) private readonly notificaciones: NotificacionRepository,
    @Inject(ORIGEN_NOTIFICACION_REPOSITORY) private readonly origenes: OrigenNotificacionRepository,
    @Inject(ENVIADOR_EMAIL) private readonly enviador: EnviadorEmail,
    private readonly config: ConfigService<Env, true>,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(EnviarEmailsPendientesUseCase.name);
  }

  async execute(): Promise<void> {
    for (const pendiente of await this.notificaciones.listarEmailsPendientes(new Date(), LOTE)) {
      await this.procesar(pendiente);
    }
  }

  private async procesar({ notificacion, destinatario, intentos }: EmailPendiente): Promise<void> {
    const { id, titulo, mensaje } = notificacion.datos;

    if (await this.yaLoVio(notificacion.datos)) {
      await this.notificaciones.registrarEmail(id, { estado: "Omitido", intentos, proximoEnvio: null });
      return;
    }

    try {
      await this.enviador.enviar({ destinatario, asunto: titulo, texto: `${mensaje}\n\nVer en JobBranch: ${this.config.get("WEB_URL", { infer: true })}/notificaciones` });
    } catch (error) {
      const espera = ESPERAS_MS[intentos];
      await this.notificaciones.registrarEmail(id, {
        estado: espera === undefined ? "Fallido" : "Pendiente",
        intentos: intentos + 1,
        proximoEnvio: espera === undefined ? null : new Date(Date.now() + espera),
      });
      // The address stays out of the log.
      this.logger.warn(`Email failed notificacion=${id} attempt=${intentos + 1}: ${error instanceof Error ? error.name : "unknown error"}`);
      return;
    }

    await this.notificaciones.registrarEmail(id, { estado: "Enviado", intentos: intentos + 1, proximoEnvio: null });
    this.logger.log(`Email sent notificacion=${id}`);
  }

  private async yaLoVio({ tipo, estado, claveEvento }: EmailPendiente["notificacion"]["datos"]): Promise<boolean> {
    return tipo === "MENSAJE_RECIBIDO" && (estado === "Leída" || estado === "Archivada" || (await this.origenes.mensajeLeido(claveEvento)));
  }
}
