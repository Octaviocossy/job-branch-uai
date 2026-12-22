import type { PersonaTipo, PreferenciaNotificacion } from "@repo/models";

export const PREFERENCIA_REPOSITORY = Symbol("PREFERENCIA_REPOSITORY");

export interface PreferenciaRepository {
  /** The Usuario's role, or null while it has no Persona. */
  buscarRol(usuarioId: string): Promise<PersonaTipo | null>;
  listar(usuarioId: string): Promise<PreferenciaNotificacion[]>;
  guardar(usuarioId: string, preferencias: readonly PreferenciaNotificacion[]): Promise<void>;
}
