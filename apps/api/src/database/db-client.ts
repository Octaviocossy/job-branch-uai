import type { NodePgQueryResultHKT } from "drizzle-orm/node-postgres";
import type { PgDatabase } from "drizzle-orm/pg-core";
import type * as schema from "./schema/index";

/** Accepted by both the database and a `db.transaction(tx => ...)` callback's `tx`, so writes that must be atomic can share one client. */
export type DbClient = PgDatabase<NodePgQueryResultHKT, typeof schema>;
