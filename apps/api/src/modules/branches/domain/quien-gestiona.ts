/** Who works on a branch: its responsible Recruiter, or the Postulante of one that has none (invariant 26). */
export function usuarioQueGestiona({ usuarioId, recruiterUsuarioId }: { usuarioId: string; recruiterUsuarioId?: string | null }): string {
  return recruiterUsuarioId ?? usuarioId;
}
