import { Inject, Injectable } from "@nestjs/common";
import type { TipoOrigen } from "@repo/models";
import { and, eq, isNotNull, or } from "drizzle-orm";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/database.module";
import { applications, empresas, mensajes, vacantes } from "../../../database/schema/index";
import type { DescripcionRama, OrigenNotificacionRepository } from "../domain/origen-notificacion.repository";

@Injectable()
export class DrizzleOrigenNotificacionRepository implements OrigenNotificacionRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async sigueVigente(tipoOrigen: TipoOrigen, idOrigen: string): Promise<boolean> {
    if (tipoOrigen === "Vacante") {
      const [vacante] = await this.db.select({ estado: vacantes.estado }).from(vacantes).where(eq(vacantes.id, idOrigen));

      return vacante !== undefined && vacante.estado !== "Cerrada";
    }

    if (tipoOrigen === "Evaluacion") {
      return false;
    }

    const [rama] = await this.db.select({ id: applications.id }).from(applications).where(eq(applications.id, idOrigen));

    return rama !== undefined;
  }

  async esAccesiblePor(usuarioId: string, tipoOrigen: TipoOrigen, idOrigen: string): Promise<boolean> {
    if (tipoOrigen === "Vacante") {
      const [vacante] = await this.db
        .select({ id: vacantes.id })
        .from(vacantes)
        .where(and(eq(vacantes.id, idOrigen), isNotNull(vacantes.fechaPublicacion)));

      return vacante !== undefined;
    }

    if (tipoOrigen === "Evaluacion") {
      return false;
    }

    const [rama] = await this.db
      .select({ id: applications.id })
      .from(applications)
      .where(and(eq(applications.id, idOrigen), eq(applications.archived, false), or(eq(applications.usuarioId, usuarioId), eq(applications.recruiterUsuarioId, usuarioId))));

    return rama !== undefined;
  }

  async describirRama(ramaId: string): Promise<DescripcionRama | null> {
    const [rama] = await this.db
      .select({ puesto: vacantes.titulo, empresa: empresas.nombre })
      .from(applications)
      .innerJoin(vacantes, eq(applications.vacanteId, vacantes.id))
      .innerJoin(empresas, eq(vacantes.empresaId, empresas.id))
      .where(eq(applications.id, ramaId));

    return rama ?? null;
  }

  async mensajeLeido(mensajeId: string): Promise<boolean> {
    const [mensaje] = await this.db.select({ leidoAt: mensajes.leidoAt }).from(mensajes).where(eq(mensajes.id, mensajeId));

    return mensaje?.leidoAt != null;
  }
}
