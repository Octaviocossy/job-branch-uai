import { Inject, Injectable } from "@nestjs/common";
import { and, eq, exists, isNotNull, notExists } from "drizzle-orm";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/database.module";
import { evaluacionesTecnicas, preguntas, resultadosTecnologia } from "../../../database/schema/index";
import type { ResultadoTecnologia } from "../domain/resultado-tecnologia";
import type { RepositorioResultados } from "../domain/resultados.repository";

@Injectable()
export class DrizzleRepositorioResultados implements RepositorioResultados {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** One statement, so an evaluation has all of its results or none. */
  async guardar(evaluacionId: string, resultados: readonly ResultadoTecnologia[]): Promise<void> {
    if (resultados.length === 0) {
      return;
    }

    await this.db
      .insert(resultadosTecnologia)
      .values(resultados.map((resultado) => ({ evaluacionId, ...resultado.toModel() })))
      .onConflictDoNothing({ target: [resultadosTecnologia.evaluacionId, resultadosTecnologia.tecnologia] });
  }

  async buscarSinConsolidar(): Promise<string[]> {
    const filas = await this.db
      .select({ id: evaluacionesTecnicas.id })
      .from(evaluacionesTecnicas)
      .where(
        and(
          isNotNull(evaluacionesTecnicas.fechaVeredicto),
          exists(
            this.db
              .select({ id: preguntas.id })
              .from(preguntas)
              .where(and(eq(preguntas.plantillaId, evaluacionesTecnicas.plantillaId), isNotNull(preguntas.tecnologia))),
          ),
          notExists(this.db.select({ id: resultadosTecnologia.id }).from(resultadosTecnologia).where(eq(resultadosTecnologia.evaluacionId, evaluacionesTecnicas.id))),
        ),
      );

    return filas.map(({ id }) => id);
  }
}
