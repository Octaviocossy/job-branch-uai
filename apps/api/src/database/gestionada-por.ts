import { and, eq, isNull, or } from "drizzle-orm";
import { applications } from "./schema/index";

/** `usuarioQueGestiona` as a condition on `applications`: the branches this Usuario works on (invariant 26). */
export function gestionadaPor(usuarioId: string) {
  return or(eq(applications.recruiterUsuarioId, usuarioId), and(isNull(applications.recruiterUsuarioId), eq(applications.usuarioId, usuarioId)));
}
