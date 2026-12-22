import type { BranchAuditAction } from "@repo/models";
import { eq, sql } from "drizzle-orm";
import type { DbClient } from "./db-client";
import { applications, branchAudit } from "./schema/index";

export type BranchSnapshot = Record<string, unknown>;

/** The whole audited state of an Application. It leaves out what invariant 25 keeps private: `notes` and `salary`. */
export function snapshotDeRama(row: typeof applications.$inferSelect): BranchSnapshot {
  return {
    id: row.id,
    usuarioId: row.usuarioId,
    recruiterUsuarioId: row.recruiterUsuarioId,
    vacanteId: row.vacanteId,
    cvVersionId: row.cvVersionId,
    status: row.status,
    appliedDate: row.appliedDate,
    lastUpdated: row.lastUpdated,
    techStack: row.techStack,
    location: row.location,
    source: row.source,
    archived: row.archived,
  };
}

/** The state before a change. It locks the row, so nothing alters it between this read and the change. */
export async function leerRamaAntes(tx: DbClient, branchId: string): Promise<BranchSnapshot | null> {
  const [row] = await tx.select().from(applications).where(eq(applications.id, branchId)).for("update");

  return row ? snapshotDeRama(row) : null;
}

export interface CambioDeRama {
  branchId: string;
  /** Null when the application itself caused the change. */
  actorUserId: string | null;
  action: BranchAuditAction;
  before: BranchSnapshot | null;
  hitoId: string | null;
  /** For a change that is not of the Application's own row. Otherwise its state is read back, once changed. */
  after?: BranchSnapshot;
}

/** Records a change in the transaction that makes it: a change rolled back leaves no record. */
export async function registrarCambioDeRama(tx: DbClient, { branchId, actorUserId, action, before, hitoId, after }: CambioDeRama): Promise<void> {
  const [row] = after ? [] : await tx.select().from(applications).where(eq(applications.id, branchId));

  await tx.insert(branchAudit).values({
    branchId,
    actorUserId,
    action,
    beforeSnapshot: before,
    afterSnapshot: after ?? (row ? snapshotDeRama(row) : null),
    hitoId,
    // One transaction can record several changes, and `now()` is the same for all of them.
    occurredAt: sql`clock_timestamp()`,
  });
}
