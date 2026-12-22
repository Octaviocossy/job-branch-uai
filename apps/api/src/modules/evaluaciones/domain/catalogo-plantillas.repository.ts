import type { Tecnologia } from "@repo/models";
import type { PlantillaTest } from "./plantilla-test";

export const CATALOGO_PLANTILLAS = Symbol("CATALOGO_PLANTILLAS");

/**
 * The «Catálogo» of test templates (SPEC 19.20): one bank that every Recruiter shares. A write sees a template together
 * with its other versions, because "one active version" and "unique number" are rules over all of them.
 */
export interface CatalogoPlantillas {
  listar(): Promise<PlantillaTest[]>;
  /** The active templates that share at least one of the technologies, by title. */
  buscarPorTecnologia(tecnologias: readonly Tecnologia[]): Promise<PlantillaTest[]>;
  buscarPorId(id: string): Promise<PlantillaTest | null>;
  agregar(plantilla: PlantillaTest): Promise<void>;
  /**
   * Hands `cambio` the template and its other versions while no request can change any of them, and stores them all.
   * Null when the template does not exist.
   */
  modificar(id: string, cambio: (plantilla: PlantillaTest, otras: readonly PlantillaTest[]) => void): Promise<PlantillaTest | null>;
  /** The same lock, for a new version of the template: stores the one `cambio` returns. */
  derivar(id: string, cambio: (origen: PlantillaTest, familia: readonly PlantillaTest[]) => PlantillaTest): Promise<PlantillaTest | null>;
  /** The same lock; deletes the template once `validar` accepts it. False when it does not exist. */
  descartar(id: string, validar: (plantilla: PlantillaTest) => void): Promise<boolean>;
}
