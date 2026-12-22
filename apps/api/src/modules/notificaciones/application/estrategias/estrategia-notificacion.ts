import type { PreferenciaNotificacion } from "@repo/models";
import type { Notificacion } from "../../domain/notificacion";

/** Strategy: one way of making a notification reach its recipient. */
export interface EstrategiaNotificacion {
  aplica(preferencia: PreferenciaNotificacion): boolean;
  entregar(notificacion: Notificacion): Promise<void>;
}
