import type { ResultadoTecnologia } from "./resultado-tecnologia";

export const REPOSITORIO_RESULTADOS = Symbol("REPOSITORIO_RESULTADOS");

/** Stores the result by technology of corrected evaluations, which the metrics read. */
export interface RepositorioResultados {
  /** Stores each result once: repeating it for the same evaluation changes nothing. */
  guardar(evaluacionId: string, resultados: readonly ResultadoTecnologia[]): Promise<void>;
  /** Evaluations with a verdict and a question with a technology, but no stored result. */
  buscarSinConsolidar(): Promise<string[]>;
}
