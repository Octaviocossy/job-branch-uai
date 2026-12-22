import type { ListarNotificacionesQuery } from "@repo/models";
import type { EstadoEmail } from "../../../database/schema/notificaciones.schema";
import type { Notificacion } from "./notificacion";

export const NOTIFICACION_REPOSITORY = Symbol("NOTIFICACION_REPOSITORY");

export interface PaginaNotificaciones {
  items: Notificacion[];
  /** Pass it as `antesDe` for the next page; null on the last one. */
  siguiente: string | null;
}

/** An email copy whose time has come. */
export interface EmailPendiente {
  notificacion: Notificacion;
  destinatario: string;
  intentos: number;
}

export interface ResultadoEmail {
  estado: EstadoEmail;
  intentos: number;
  proximoEnvio: Date | null;
}

export interface NotificacionRepository {
  /** `false` when the same event already notified this Usuario. */
  agregar(notificacion: Notificacion): Promise<boolean>;
  guardar(notificacion: Notificacion): Promise<void>;
  buscar(id: string, usuarioId: string): Promise<Notificacion | null>;
  listar(usuarioId: string, query: ListarNotificacionesQuery): Promise<PaginaNotificaciones>;
  contarNoLeidas(usuarioId: string): Promise<number>;
  marcarTodasLeidas(usuarioId: string, ahora: Date): Promise<void>;
  /** Emitted before `antesDe` and still Pendiente: their dispatch was cut short. */
  listarPendientes(antesDe: Date): Promise<Notificacion[]>;
  registrarEmail(id: string, resultado: ResultadoEmail): Promise<void>;
  listarEmailsPendientes(ahora: Date, limite: number): Promise<EmailPendiente[]>;
}
