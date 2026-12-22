import type { TipoOrigen } from "@repo/models";

export const ORIGEN_NOTIFICACION_REPOSITORY = Symbol("ORIGEN_NOTIFICACION_REPOSITORY");

export interface DescripcionRama {
  puesto: string;
  empresa: string;
}

/** What a notification is about, read from the modules that own it. The `idOrigen` of a Chat is its branch. */
export interface OrigenNotificacionRepository {
  /** False once the origin is gone, or is a vacancy already closed. */
  sigueVigente(tipoOrigen: TipoOrigen, idOrigen: string): Promise<boolean>;
  esAccesiblePor(usuarioId: string, tipoOrigen: TipoOrigen, idOrigen: string): Promise<boolean>;
  describirRama(ramaId: string): Promise<DescripcionRama | null>;
  mensajeLeido(mensajeId: string): Promise<boolean>;
}
