import type { CriteriosBusqueda } from "@repo/models";
import type { Suscripcion } from "./suscripcion";
import type { Vacante } from "./vacante";

export const SUSCRIPCION_REPOSITORY = Symbol("SUSCRIPCION_REPOSITORY");

export interface SuscripcionConConteo {
  suscripcion: Suscripcion;
  vacantesNotificadas: number;
}

export interface SuscripcionRepository {
  listar(usuarioId: string): Promise<SuscripcionConConteo[]>;
  /**
   * Hands `cambio` every alert of the Postulante and stores the one it returns, while no other request can change that
   * Postulante's alerts: the limit and the no-duplicates rule hold under parallel requests.
   */
  modificar(usuarioId: string, cambio: (existentes: Suscripcion[]) => Suscripcion): Promise<Suscripcion>;
  eliminar(id: string, usuarioId: string): Promise<boolean>;
  /** Distinct Postulantes with an active alert that these criteria would match. */
  contarPostulantes(criterios: CriteriosBusqueda): Promise<number>;
  /** Active alerts matching the vacancy that existed when it was published. */
  buscarCoincidentes(vacante: Vacante): Promise<Suscripcion[]>;
  registrarCoincidencias(vacanteId: string, suscripcionIds: string[]): Promise<void>;
}
