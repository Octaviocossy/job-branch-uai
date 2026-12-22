import type { CvVersion } from "@/models";

/** A version may back an application only with a file attached and while not archived (invariants 5 and 7). */
export function esUtilizable({ estado }: Pick<CvVersion, "estado">): boolean {
  return estado === "disponible" || estado === "seleccionado_salida";
}

/** The version a dialog preselects: the Output Profile, else the first usable one. */
export function perfilInicial(versiones: CvVersion[]): CvVersion | undefined {
  const utilizables = versiones.filter(esUtilizable);

  return utilizables.find(({ esPerfilSalida }) => esPerfilSalida) ?? utilizables[0];
}
