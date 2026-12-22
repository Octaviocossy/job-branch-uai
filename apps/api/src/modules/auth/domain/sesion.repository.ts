import type { Sesion } from "./sesion";

export const SESION_REPOSITORY = Symbol("SESION_REPOSITORY");

export interface NuevaSesion {
  usuarioId: string;
  /** SHA-256 hex of the issued JWT, never the token (invariant 14). */
  tokenJWT: string;
  fechaEmision: Date;
  fechaExpiracion: Date;
}

export interface IntentoFallido {
  /** Null when nobody has that email. */
  usuarioId: string | null;
  email: string;
}

/** Every write leaves its record in the audit trail of accesses, in the same transaction. */
export interface SesionRepository {
  /** Records a LOGIN. */
  crear(nueva: NuevaSesion): Promise<Sesion>;
  /** `tokenJWT` is the token's hash, as stored. */
  buscarPorToken(tokenJWT: string): Promise<Sesion | null>;
  buscarPorId(id: string): Promise<Sesion | null>;
  /**
   * Persists `fechaExpiracion`, the only mutable field, and records a LOGOUT. A Sesion that had already ended stays as it
   * was and records nothing. No Sesion row is ever deleted (invariant 14).
   */
  guardar(sesion: Sesion): Promise<void>;
  /** Records a LOGIN_FAILED. It starts no Sesion. */
  registrarIntentoFallido(intento: IntentoFallido): Promise<void>;
}
