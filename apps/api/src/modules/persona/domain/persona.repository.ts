import type { CreatePersonaInput, Persona, PostulanteConPerfil, RecruiterResponsable } from "@repo/models";

export const PERSONA_REPOSITORY = Symbol("PERSONA_REPOSITORY");

export interface PersonaRepository {
  /**
   * Creates the Persona and hands it `raices` — ids of the permission components it holds as roots — in one
   * transaction, so a Persona never exists without roots (invariant 12). When the grant fails nothing is persisted.
   */
  create(input: CreatePersonaInput, raices: readonly string[]): Promise<Persona>;
  findByUsuarioId(usuarioId: string): Promise<Persona | null>;
  /** The Postulantes a Recruiter can add to a vacancy: those with an Output Profile, ordered by name. */
  listarPostulantesConPerfil(): Promise<PostulanteConPerfil[]>;
  /** Every registered Recruiter, by name. */
  listarRecruiters(): Promise<RecruiterResponsable[]>;
  /** Null when the Usuario does not exist or is not a Recruiter. */
  buscarRecruiter(usuarioId: string): Promise<RecruiterResponsable | null>;
  /** Sets or, with null, clears a Recruiter's LinkedIn; null when the Usuario is not a Recruiter. */
  actualizarLinkedin(usuarioId: string, linkedin: string | null): Promise<RecruiterResponsable | null>;
}
