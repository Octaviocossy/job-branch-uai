import { Inject, Injectable } from "@nestjs/common";
import { type ApplicationStatus, type CreateRecordatorioInput, type FollowupContacto, type Recordatorio, type RecordatorioEstado, TERMINAL_STATUSES } from "@repo/models";
import { and, asc, eq, inArray, isNull, notInArray, type SQL } from "drizzle-orm";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/database.module";
import { gestionadaPor } from "../../../database/gestionada-por";
import { applications, empresas, recordatorios, usuarios, vacantes } from "../../../database/schema/index";
import type { FollowupBranch, FollowupRepository } from "../domain/followup.repository";

const branchColumns = {
  ramaId: applications.id,
  usuarioId: applications.usuarioId,
  recruiterUsuarioId: applications.recruiterUsuarioId,
  company: empresas.nombre,
  role: vacantes.titulo,
  status: applications.status,
  lastUpdated: applications.lastUpdated,
  postulanteNombre: usuarios.nombreCompleto,
  postulanteEmail: usuarios.email,
  recruiterName: applications.recruiterName,
  recruiterLinkedin: applications.recruiterLinkedin,
  recruiterEmail: applications.recruiterEmail,
};

@Injectable()
export class DrizzleFollowupRepository implements FollowupRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  findActiveBranches(usuarioId: string): Promise<FollowupBranch[]> {
    return this.selectActiveBranches(gestionadaPor(usuarioId));
  }

  findAllActiveBranches(): Promise<FollowupBranch[]> {
    return this.selectActiveBranches();
  }

  async findBranchById(ramaId: string): Promise<FollowupBranch | null> {
    const [row] = await this.branchQuery().where(eq(applications.id, ramaId));

    return row ? toFollowupBranch(row) : null;
  }

  findRecordatorios(ramaIds: string[]): Promise<Map<string, Recordatorio>> {
    return this.selectRecordatorios(this.db, ramaIds);
  }

  async upsertRecordatorio(input: CreateRecordatorioInput): Promise<Recordatorio> {
    return this.db.transaction(async (tx) => {
      // The lock makes the daily job and a click take turns, so that they cannot both insert. An Application may
      // have many Recordatorios (invariant 1), so no unique constraint can do it.
      await tx.select({ id: applications.id }).from(applications).where(eq(applications.id, input.ramaId)).for("update");

      const existing = (await this.selectRecordatorios(tx, [input.ramaId])).get(input.ramaId);

      const [written] = existing
        ? await tx
            .update(recordatorios)
            .set({ fechaVencimiento: input.fechaVencimiento, diasInactividad: input.diasInactividad, estado: input.estado })
            .where(eq(recordatorios.id, existing.id))
            .returning()
        : await tx.insert(recordatorios).values(input).returning();

      if (!written) {
        throw new Error(`Failed to write the recordatorio of rama ${input.ramaId}`);
      }

      return toRecordatorio(written);
    });
  }

  private branchQuery() {
    return this.db
      .select(branchColumns)
      .from(applications)
      .innerJoin(vacantes, eq(applications.vacanteId, vacantes.id))
      .innerJoin(empresas, eq(vacantes.empresaId, empresas.id))
      .innerJoin(usuarios, eq(applications.usuarioId, usuarios.id));
  }

  private async selectActiveBranches(filtro?: SQL): Promise<FollowupBranch[]> {
    const rows = await this.branchQuery().where(and(filtro, eq(applications.archived, false), notInArray(applications.status, [...TERMINAL_STATUSES])));

    return rows.map(toFollowupBranch);
  }

  private async selectRecordatorios(db: Pick<Database, "select">, ramaIds: string[]): Promise<Map<string, Recordatorio>> {
    if (ramaIds.length === 0) {
      return new Map();
    }

    // A row with an evaluation is that test's deadline reminder, not the branch's follow-up.
    const rows = await db
      .select()
      .from(recordatorios)
      .where(and(inArray(recordatorios.ramaId, ramaIds), isNull(recordatorios.evaluacionId)))
      .orderBy(asc(recordatorios.fechaVencimiento), asc(recordatorios.id));

    // In ascending order, the latest of each branch is the one that stays.
    return new Map(rows.map((row) => [row.ramaId, toRecordatorio(row)]));
  }
}

interface FollowupBranchRow {
  ramaId: string;
  usuarioId: string;
  recruiterUsuarioId: string | null;
  company: string;
  role: string;
  status: string;
  lastUpdated: string;
  postulanteNombre: string;
  postulanteEmail: string;
  recruiterName: string | null;
  recruiterLinkedin: string | null;
  recruiterEmail: string | null;
}

function toFollowupBranch(row: FollowupBranchRow): FollowupBranch {
  return {
    ramaId: row.ramaId,
    usuarioId: row.usuarioId,
    recruiterUsuarioId: row.recruiterUsuarioId,
    company: row.company,
    role: row.role,
    status: row.status as ApplicationStatus,
    lastUpdated: row.lastUpdated,
    contacto: toContacto(row),
  };
}

/** A published branch is worked on by its Recruiter, who writes to the Postulante; an external one, the other way. */
function toContacto(row: FollowupBranchRow): FollowupContacto | null {
  if (row.recruiterUsuarioId) {
    return { rol: "postulante", nombre: row.postulanteNombre, email: row.postulanteEmail };
  }

  if (!row.recruiterName) {
    return null;
  }

  return {
    rol: "recruiter",
    nombre: row.recruiterName,
    ...(row.recruiterEmail ? { email: row.recruiterEmail } : {}),
    ...(row.recruiterLinkedin ? { linkedin: row.recruiterLinkedin } : {}),
  };
}

interface RecordatorioRow {
  id: string;
  ramaId: string;
  fechaVencimiento: string;
  diasInactividad: number;
  estado: string;
}

function toRecordatorio(row: RecordatorioRow): Recordatorio {
  return {
    id: row.id,
    ramaId: row.ramaId,
    fechaVencimiento: row.fechaVencimiento,
    diasInactividad: row.diasInactividad,
    estado: row.estado as RecordatorioEstado,
  };
}
