import { Inject, Injectable } from "@nestjs/common";
import type { BranchAuditAction, BranchAuditRecord, BranchAuditReport, BranchAuditReportQuery, ChatAuditRecord, SessionAuditReport, SessionAuditReportQuery } from "@repo/models";
import { and, count, desc, eq, ilike, inArray, or, type SQL, sql } from "drizzle-orm";
import { alias, type PgColumn } from "drizzle-orm/pg-core";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/database.module";
import { applications, branchAudit, chatAudit, cvVersions, empresas, hitos, sessionAudit, usuarios, vacantes } from "../../../database/schema";
import type { AuditRepository } from "../domain/audit.repository";

type Snapshot = Record<string, unknown> | null;

const actores = alias(usuarios, "actores");
const postulantes = alias(usuarios, "postulantes");

/** The filters both reports share. The days are Argentina's, whatever the time zone of the server. */
function filtros({ desde, hasta, usuario }: { desde?: string; hasta?: string; usuario?: string }, occurredAt: PgColumn, buscables: PgColumn[]): (SQL | undefined)[] {
  const dia = sql`(${occurredAt} at time zone 'America/Argentina/Buenos_Aires')::date`;
  // `%` and `_` are what the reader typed, not wildcards.
  const patron = usuario && `%${usuario.replace(/[\\%_]/g, "\\$&")}%`;

  return [desde ? sql`${dia} >= ${desde}` : undefined, hasta ? sql`${dia} <= ${hasta}` : undefined, patron ? or(...buscables.map((columna) => ilike(columna, patron))) : undefined];
}

@Injectable()
export class DrizzleAuditRepository implements AuditRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async listBranchAudit(branchId: string): Promise<BranchAuditRecord[]> {
    const rows = await this.db.select().from(branchAudit).where(eq(branchAudit.branchId, branchId)).orderBy(desc(branchAudit.occurredAt));

    return rows.map((row) => ({
      ...row,
      occurredAt: row.occurredAt,
    }));
  }

  async listChatAudit(branchId: string): Promise<ChatAuditRecord[]> {
    const rows = await this.db.select().from(chatAudit).where(eq(chatAudit.branchId, branchId)).orderBy(desc(chatAudit.occurredAt));

    return rows.map((row) => ({
      ...row,
      occurredAt: row.occurredAt,
    }));
  }

  async reportBranches({ accion, pagina, limite, ...query }: BranchAuditReportQuery): Promise<BranchAuditReport> {
    const where = and(accion && eq(branchAudit.action, accion), ...filtros(query, branchAudit.occurredAt, [actores.nombreCompleto, actores.email]));
    const [total] = await this.db.select({ filas: count() }).from(branchAudit).leftJoin(actores, eq(branchAudit.actorUserId, actores.id)).where(where);
    const rows = await this.db
      .select({
        registro: branchAudit,
        actor: { usuarioId: actores.id, nombre: actores.nombreCompleto, email: actores.email },
        role: vacantes.titulo,
        company: empresas.nombre,
        postulante: postulantes.nombreCompleto,
        hito: hitos.tipo,
      })
      .from(branchAudit)
      .leftJoin(actores, eq(branchAudit.actorUserId, actores.id))
      .leftJoin(applications, eq(branchAudit.branchId, applications.id))
      .leftJoin(postulantes, eq(applications.usuarioId, postulantes.id))
      .leftJoin(vacantes, eq(applications.vacanteId, vacantes.id))
      .leftJoin(empresas, eq(vacantes.empresaId, empresas.id))
      .leftJoin(hitos, eq(branchAudit.hitoId, hitos.id))
      .where(where)
      .orderBy(desc(branchAudit.occurredAt), desc(branchAudit.id))
      .limit(limite)
      .offset((pagina - 1) * limite);
    const nombrar = await this.nombrador(rows.flatMap(({ registro }) => [registro.beforeSnapshot ?? null, registro.afterSnapshot ?? null]));

    return {
      total: total?.filas ?? 0,
      items: rows.map(({ registro, actor, role, company, postulante, hito }) => ({
        id: registro.id,
        action: registro.action as BranchAuditAction,
        occurredAt: registro.occurredAt.toISOString(),
        actor,
        branch: postulante === null ? null : { id: registro.branchId, company: company ?? "", role: role ?? "", postulante },
        hito,
        before: nombrar(registro.beforeSnapshot ?? null),
        after: nombrar(registro.afterSnapshot ?? null),
      })),
    };
  }

  async reportSessions({ accion, pagina, limite, ...query }: SessionAuditReportQuery): Promise<SessionAuditReport> {
    const where = and(accion && eq(sessionAudit.action, accion), ...filtros(query, sessionAudit.occurredAt, [usuarios.nombreCompleto, sessionAudit.email]));
    const [total] = await this.db.select({ filas: count() }).from(sessionAudit).leftJoin(usuarios, eq(sessionAudit.usuarioId, usuarios.id)).where(where);
    const rows = await this.db
      .select({ registro: sessionAudit, usuario: { usuarioId: usuarios.id, nombre: usuarios.nombreCompleto, email: usuarios.email } })
      .from(sessionAudit)
      .leftJoin(usuarios, eq(sessionAudit.usuarioId, usuarios.id))
      .where(where)
      .orderBy(desc(sessionAudit.occurredAt), desc(sessionAudit.id))
      .limit(limite)
      .offset((pagina - 1) * limite);

    return {
      total: total?.filas ?? 0,
      items: rows.map(({ registro: { id, action, occurredAt, email }, usuario }) => ({ id, action, occurredAt: occurredAt.toISOString(), usuario, email })),
    };
  }

  /** Reads once the names behind the ids of a page of snapshots, and returns what writes them in place of the ids. */
  private async nombrador(snapshots: readonly Snapshot[]): Promise<(snapshot: Snapshot) => Snapshot> {
    const ids = (...claves: string[]) => [
      ...new Set(snapshots.flatMap((snapshot) => claves.map((clave) => snapshot?.[clave])).filter((id): id is string => typeof id === "string")),
    ];
    const [personas, puestos, cvs] = await Promise.all([
      this.db
        .select({ id: usuarios.id, nombre: usuarios.nombreCompleto })
        .from(usuarios)
        .where(inArray(usuarios.id, ids("usuarioId", "recruiterUsuarioId"))),
      this.db
        .select({ id: vacantes.id, nombre: vacantes.titulo })
        .from(vacantes)
        .where(inArray(vacantes.id, ids("vacanteId"))),
      this.db
        .select({ id: cvVersions.id, nombre: cvVersions.name })
        .from(cvVersions)
        .where(inArray(cvVersions.id, ids("cvVersionId"))),
    ]);
    const nombres = new Map([...personas, ...puestos, ...cvs].map(({ id, nombre }) => [id, nombre]));
    const conNombre = new Set(["usuarioId", "recruiterUsuarioId", "vacanteId", "cvVersionId"]);

    return (snapshot) =>
      snapshot && Object.fromEntries(Object.entries(snapshot).map(([clave, valor]) => [clave, conNombre.has(clave) ? (nombres.get(valor as string) ?? valor) : valor]));
  }
}
