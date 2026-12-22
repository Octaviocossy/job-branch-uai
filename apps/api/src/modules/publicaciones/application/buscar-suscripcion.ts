import { SuscripcionNoEncontradaError } from "../domain/errors/publicaciones.errors";
import type { Suscripcion } from "../domain/suscripcion";

/** The alert with that id among the Postulante's own: somebody else's is simply not there. */
export function buscarSuscripcion(propias: readonly Suscripcion[], id: string): Suscripcion {
  const suscripcion = propias.find((candidata) => candidata.id === id);

  if (!suscripcion) {
    throw new SuscripcionNoEncontradaError();
  }

  return suscripcion;
}
