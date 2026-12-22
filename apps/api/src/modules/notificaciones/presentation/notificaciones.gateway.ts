import { type OnGatewayConnection, WebSocketGateway, WebSocketServer } from "@nestjs/websockets";
import type { Server, Socket } from "socket.io";
import { JwtService } from "../../../shared/auth/jwt.service";
import { AppLogger } from "../../../shared/logger/app.logger";
import { ValidarSesionUseCase } from "../../auth/application/use-cases/validar-sesion.use-case";
import type { CanalTiempoReal } from "../domain/canales";

export const EVENTO_CAMBIO = "notificaciones:cambio";

const ACCION = "notificacion.countUnread";
const salaDe = (usuarioId: string) => `usuario:${usuarioId}`;

/**
 * The real-time channel. It authenticates like `JwtAuthGuard` — a valid token naming a live Sesion that holds the
 * Accion — carries only the unread count, and accepts no message from the client.
 */
@WebSocketGateway()
export class NotificacionesGateway implements OnGatewayConnection, CanalTiempoReal {
  @WebSocketServer()
  private readonly servidor!: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly validarSesion: ValidarSesionUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(NotificacionesGateway.name);
  }

  async handleConnection(cliente: Socket): Promise<void> {
    const usuarioId = await this.autenticar(cliente);

    if (!usuarioId) {
      cliente.disconnect(true);
      return;
    }

    await cliente.join(salaDe(usuarioId));
  }

  async avisar(usuarioId: string, noLeidas: number): Promise<void> {
    for (const cliente of await this.servidor.in(salaDe(usuarioId)).fetchSockets()) {
      // The Sesion may have ended since the socket opened.
      if (await this.autenticar(cliente)) {
        cliente.emit(EVENTO_CAMBIO, { noLeidas });
      } else {
        cliente.disconnect(true);
      }
    }
  }

  private async autenticar({ handshake }: Pick<Socket, "handshake">): Promise<string | null> {
    const token: unknown = handshake.auth.token;

    if (typeof token !== "string") {
      return null;
    }

    try {
      const { sub } = this.jwtService.verify(token);
      const vigente = await this.validarSesion.execute(token);

      return vigente?.contexto.tienePermiso(ACCION) ? sub : null;
    } catch {
      return null;
    }
  }
}
