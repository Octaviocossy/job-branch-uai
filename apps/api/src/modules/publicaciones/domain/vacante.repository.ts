import type { CriteriosBusqueda } from "@repo/models";
import type { Vacante } from "./vacante";

export const VACANTE_REPOSITORY = Symbol("VACANTE_REPOSITORY");

export interface VacanteConRamas {
  vacante: Vacante;
  ramas: number;
  ramasActivas: number;
}

export interface VacanteConRecruiter {
  vacante: Vacante;
  recruiterNombre: string;
}

export interface VacanteParaPostular extends VacanteConRecruiter {
  /** Id of the user's non-archived Application to the vacancy. */
  ramaPropiaId: string | null;
}

/** Only ever reads and writes vacancies published in JobBranch; external ones belong to `branches`. */
export interface VacanteRepository {
  listarPorRecruiter(recruiterUsuarioId: string): Promise<VacanteConRamas[]>;
  buscarPropia(id: string, recruiterUsuarioId: string): Promise<Vacante | null>;
  buscarPorId(id: string): Promise<VacanteConRecruiter | null>;
  agregar(vacante: Vacante): Promise<void>;
  /** Writes only if the row still holds the state the entity was read with; `false` when it does not. */
  guardar(vacante: Vacante): Promise<boolean>;
  /** Deletes a Borrador; `false` when it is no longer one. */
  descartar(vacante: Vacante): Promise<boolean>;
  contarRamasActivas(id: string): Promise<number>;
  /** Id of the user's non-archived Application to the vacancy. */
  buscarRamaVigente(id: string, usuarioId: string): Promise<string | null>;
  /** How many vacancies an alert with these criteria would match today. */
  contarPublicadas(criterios: CriteriosBusqueda, hoy: string): Promise<number>;
  /** Published, unexpired vacancies matching the criteria, the most recent first. No technology means any. */
  listarPublicadas(criterios: CriteriosBusqueda, hoy: string, usuarioId: string): Promise<VacanteParaPostular[]>;
  /** Records as Vencida every vacancy past its date; returns how many. */
  expirar(hoy: string): Promise<number>;
  /** Published vacancies whose subscribers were not all notified. */
  listarSinNotificar(): Promise<string[]>;
  marcarNotificada(id: string): Promise<void>;
}
