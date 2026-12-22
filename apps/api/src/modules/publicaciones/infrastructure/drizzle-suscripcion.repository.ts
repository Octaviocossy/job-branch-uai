import { Inject, Injectable } from "@nestjs/common";
import type { CriteriosBusqueda } from "@repo/models";
import { and, arrayOverlaps, count, countDistinct, desc, eq, isNull, lte, or } from "drizzle-orm";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/database.module";
import { suscripcionCoincidencias, suscripciones, usuarios } from "../../../database/schema/index";
import { Suscripcion } from "../domain/suscripcion";
import type { SuscripcionConConteo, SuscripcionRepository } from "../domain/suscripcion.repository";
import type { Vacante } from "../domain/vacante";

@Injectable()
export class DrizzleSuscripcionRepository implements SuscripcionRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async listar(usuarioId: string): Promise<SuscripcionConConteo[]> {
    const filas = await this.db
      .select({ suscripcion: suscripciones, vacantesNotificadas: count(suscripcionCoincidencias.vacanteId) })
      .from(suscripciones)
      .leftJoin(suscripcionCoincidencias, eq(suscripcionCoincidencias.suscripcionId, suscripciones.id))
      .where(eq(suscripciones.usuarioId, usuarioId))
      .groupBy(suscripciones.id)
      .orderBy(desc(suscripciones.fechaCreacion));

    return filas.map((fila) => ({ suscripcion: new Suscripcion(fila.suscripcion), vacantesNotificadas: fila.vacantesNotificadas }));
  }

  async modificar(usuarioId: string, cambio: (existentes: Suscripcion[]) => Suscripcion): Promise<Suscripcion> {
    return this.db.transaction(async (tx) => {
      await tx.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.id, usuarioId)).for("update");

      const filas = await tx.select().from(suscripciones).where(eq(suscripciones.usuarioId, usuarioId));
      const suscripcion = cambio(filas.map((fila) => new Suscripcion(fila)));
      const { id, tecnologias, modalidad, seniority, estado, fechaCreacion } = suscripcion.datos;

      await tx
        .insert(suscripciones)
        .values({ id, usuarioId, tecnologias, modalidad, seniority, estado, fechaCreacion })
        .onConflictDoUpdate({ target: suscripciones.id, set: { tecnologias, modalidad, seniority, estado } });

      return suscripcion;
    });
  }

  async eliminar(id: string, usuarioId: string): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const propia = and(eq(suscripciones.id, id), eq(suscripciones.usuarioId, usuarioId));
      const [existente] = await tx.select({ id: suscripciones.id }).from(suscripciones).where(propia).for("update");

      if (!existente) {
        return false;
      }

      await tx.delete(suscripcionCoincidencias).where(eq(suscripcionCoincidencias.suscripcionId, id));
      await tx.delete(suscripciones).where(propia);

      return true;
    });
  }

  async contarPostulantes(criterios: CriteriosBusqueda): Promise<number> {
    if (criterios.tecnologias.length === 0) {
      return 0;
    }

    const [fila] = await this.db
      .select({ total: countDistinct(suscripciones.usuarioId) })
      .from(suscripciones)
      .where(
        and(
          eq(suscripciones.estado, "Activa"),
          arrayOverlaps(suscripciones.tecnologias, criterios.tecnologias),
          criterios.modalidad && or(isNull(suscripciones.modalidad), eq(suscripciones.modalidad, criterios.modalidad)),
          criterios.seniority && or(isNull(suscripciones.seniority), eq(suscripciones.seniority, criterios.seniority)),
        ),
      );

    return fila?.total ?? 0;
  }

  async buscarCoincidentes(vacante: Vacante): Promise<Suscripcion[]> {
    const { fechaPublicacion } = vacante.datos;

    if (fechaPublicacion === null) {
      return [];
    }

    const filas = await this.db
      .select()
      .from(suscripciones)
      .where(and(eq(suscripciones.estado, "Activa"), lte(suscripciones.fechaCreacion, fechaPublicacion)));

    return filas.map((fila) => new Suscripcion(fila)).filter((suscripcion) => suscripcion.coincidirCon(vacante.datos));
  }

  async registrarCoincidencias(vacanteId: string, suscripcionIds: string[]): Promise<void> {
    if (suscripcionIds.length === 0) {
      return;
    }

    await this.db
      .insert(suscripcionCoincidencias)
      .values(suscripcionIds.map((suscripcionId) => ({ suscripcionId, vacanteId })))
      .onConflictDoNothing();
  }
}
