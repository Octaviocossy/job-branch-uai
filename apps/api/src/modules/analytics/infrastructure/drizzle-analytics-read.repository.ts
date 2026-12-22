import { Inject, Injectable } from "@nestjs/common";
import type { ApplicationStatus } from "@repo/models";
import { and, asc, eq, inArray, isNull, or } from "drizzle-orm";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/database.module";
import { applications, cvVersions, feedback, hitos, usuarios } from "../../../database/schema/index";
import type { AnalyticsApplicationRow, AnalyticsReadRepository } from "../domain/analytics-read.repository";

@Injectable()
export class DrizzleAnalyticsReadRepository implements AnalyticsReadRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async findApplicationsByUser(userId: string): Promise<AnalyticsApplicationRow[]> {
    const applicationRows = await this.db
      .select({
        id: applications.id,
        cvVersionId: applications.cvVersionId,
        cvVersion: cvVersions.name,
        postulante: usuarios.nombreCompleto,
        status: applications.status,
        techStack: applications.techStack,
        source: applications.source,
      })
      .from(applications)
      .innerJoin(cvVersions, eq(applications.cvVersionId, cvVersions.id))
      .innerJoin(usuarios, eq(applications.usuarioId, usuarios.id))
      // A Usuario's role never changes (invariant 2), so only one of the two sides can ever match them.
      .where(or(eq(applications.usuarioId, userId), eq(applications.recruiterUsuarioId, userId)))
      // A stable order, so that the spelling shown for a skill does not change from one read to the next.
      .orderBy(asc(applications.appliedDate), asc(applications.id));

    if (applicationRows.length === 0) {
      return [];
    }

    const applicationIds = applicationRows.map((row) => row.id);
    const hitoRows = await this.db.select().from(hitos).where(inArray(hitos.ramaId, applicationIds));

    const hitoStatusesByApplication = new Map<string, ApplicationStatus[]>();

    for (const hito of hitoRows) {
      const statuses = hitoStatusesByApplication.get(hito.ramaId) ?? [];
      statuses.push(hito.status as ApplicationStatus);
      hitoStatusesByApplication.set(hito.ramaId, statuses);
    }

    const faltantes = await this.habilidadesFaltantesPorRama(userId);

    return applicationRows.map((row) => ({
      ...row,
      status: row.status as ApplicationStatus,
      hitoStatuses: hitoStatusesByApplication.get(row.id) ?? [],
      habilidadesFaltantes: faltantes.get(row.id) ?? [],
    }));
  }

  /**
   * The missing skills of the Feedback the caller may read: only that of the branches they work on (invariant 26), so
   * that a Postulante never gets what a Recruiter wrote about them.
   */
  private async habilidadesFaltantesPorRama(userId: string): Promise<Map<string, string[]>> {
    const rows = await this.db
      .select({ ramaId: hitos.ramaId, habilidades: feedback.habilidadesFaltantes })
      .from(feedback)
      .innerJoin(hitos, eq(feedback.hitoId, hitos.id))
      .innerJoin(applications, eq(hitos.ramaId, applications.id))
      .where(or(eq(applications.recruiterUsuarioId, userId), and(isNull(applications.recruiterUsuarioId), eq(applications.usuarioId, userId))))
      .orderBy(asc(hitos.registradoEn));

    const porRama = new Map<string, string[]>();

    for (const { ramaId, habilidades } of rows) {
      porRama.set(ramaId, [...(porRama.get(ramaId) ?? []), ...habilidades]);
    }

    return porRama;
  }
}
