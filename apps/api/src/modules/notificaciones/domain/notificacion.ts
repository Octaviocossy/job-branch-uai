import { randomUUID } from "node:crypto";
import type { NotificacionEstado, Notificacion as NotificacionModel, NotificacionTipo, TipoOrigen } from "@repo/models";

export interface NuevaNotificacion {
  usuarioId: string;
  tipo: NotificacionTipo;
  titulo: string;
  mensaje: string;
  tipoOrigen: TipoOrigen;
  idOrigen: string;
  /** Identifies the event: with the recipient and the tipo, it makes the notification unique. */
  claveEvento: string;
}

export interface NotificacionProps extends NuevaNotificacion {
  id: string;
  fechaEmision: Date;
  fechaLectura: Date | null;
  estado: NotificacionEstado;
}

/** A Usuario's notification. A request its estado does not allow leaves it as it is: Archivada and Cancelada are final. */
export class Notificacion {
  constructor(private props: NotificacionProps) {}

  static emitir(datos: NuevaNotificacion, ahora: Date = new Date()): Notificacion {
    return new Notificacion({ ...datos, id: randomUUID(), fechaEmision: ahora, fechaLectura: null, estado: "Pendiente" });
  }

  get datos(): Readonly<NotificacionProps> {
    return this.props;
  }

  entregar(): void {
    this.pasar(["Pendiente"], "Entregada", null);
  }

  cancelar(): void {
    this.pasar(["Pendiente"], "Cancelada", null);
  }

  marcarLeida(ahora: Date): void {
    this.pasar(["Entregada"], "Leída", ahora);
  }

  marcarNoLeida(): void {
    this.pasar(["Leída"], "Entregada", null);
  }

  archivar(): void {
    this.pasar(["Entregada", "Leída"], "Archivada", this.props.fechaLectura);
  }

  toModel(): NotificacionModel {
    const { id, tipo, titulo, mensaje, fechaEmision, fechaLectura, estado, tipoOrigen, idOrigen } = this.props;

    return { id, tipo, titulo, mensaje, fechaEmision: fechaEmision.toISOString(), fechaLectura: fechaLectura?.toISOString() ?? null, estado, tipoOrigen, idOrigen };
  }

  private pasar(desde: NotificacionEstado[], estado: NotificacionEstado, fechaLectura: Date | null): void {
    if (desde.includes(this.props.estado)) {
      this.props = { ...this.props, estado, fechaLectura };
    }
  }
}
