import { resolve } from "node:path";
import { config } from "dotenv";
import { sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../../src/database/schema/index";

if (!process.env.DATABASE_URL) {
  config({ path: resolve(__dirname, "../../.env.test") });
}

/** PostgreSQL's `deadlock_detected`. */
const DEADLOCK_DETECTED = "40P01";

export type TestDatabase = NodePgDatabase<typeof schema>;

export function makeTestDb() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle(pool, { schema });

  return { pool, db };
}

// "componentes", "formularios" and "modulos" are never truncated here: that catalog is seed data, synced at
// boot by SincronizarMatrizUseCase. "persona_componentes" empties through the usuarios -> personas cascade.
export async function truncateAll(db: TestDatabase) {
  // "usuarios" and "empresas" sit at the root of every FK chain (applications/cv_versions/personas
  // off usuarios; vacantes off empresas) — CASCADE clears every dependent table transitively.
  // "plantillas_test" hangs from neither: the bank has no owner. CASCADE takes its questions and options.
  // The audit tables name rows of other tables without a foreign key, so that no CASCADE reaches them.
  // A listener of the previous test may still be storing its notification, and the two can deadlock: PostgreSQL then
  // cancels one of them. The listener logs its failure; this side tries again.
  for (let intento = 1; ; intento++) {
    try {
      await db.execute(sql`TRUNCATE TABLE "usuarios", "empresas", "plantillas_test", "branch_audit", "chat_audit", "session_audit" RESTART IDENTITY CASCADE`);
      return;
    } catch (error) {
      if (intento === 3 || (error as { cause?: { code?: string } }).cause?.code !== DEADLOCK_DETECTED) {
        throw error;
      }
    }
  }
}
