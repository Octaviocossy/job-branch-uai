import { getTableColumns, type InferInsertModel } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import * as schema from "../../../database/schema/index";

export interface BackupTable {
  /** Key of the table in the backup file. Files already written use it, so never rename one. */
  name: string;
  table: PgTable;
}

/** Every table, each one after the tables it references: inserted in this order, deleted in reverse. */
export const BACKUP_TABLES: readonly BackupTable[] = [
  { name: "usuarios", table: schema.usuarios },
  { name: "personas", table: schema.personas },
  { name: "modulos", table: schema.modulos },
  { name: "formularios", table: schema.formularios },
  { name: "componentes", table: schema.componentes },
  { name: "personaComponentes", table: schema.personaComponentes },
  { name: "sesiones", table: schema.sesiones },
  { name: "plantillasTest", table: schema.plantillasTest },
  { name: "preguntas", table: schema.preguntas },
  { name: "opcionesRespuesta", table: schema.opcionesRespuesta },
  { name: "empresas", table: schema.empresas },
  { name: "vacantes", table: schema.vacantes },
  { name: "cvVersions", table: schema.cvVersions },
  { name: "applications", table: schema.applications },
  { name: "evaluacionesTecnicas", table: schema.evaluacionesTecnicas },
  { name: "resultadosTecnologia", table: schema.resultadosTecnologia },
  { name: "respuestasCandidato", table: schema.respuestasCandidato },
  { name: "correccionesManuales", table: schema.correccionesManuales },
  { name: "hitos", table: schema.hitos },
  { name: "feedback", table: schema.feedback },
  { name: "recordatorios", table: schema.recordatorios },
  { name: "conversaciones", table: schema.conversaciones },
  { name: "mensajes", table: schema.mensajes },
  { name: "suscripciones", table: schema.suscripciones },
  { name: "suscripcionCoincidencias", table: schema.suscripcionCoincidencias },
  { name: "notificaciones", table: schema.notificaciones },
  { name: "preferenciasNotificacion", table: schema.preferenciasNotificacion },
  { name: "branchAudit", table: schema.branchAudit },
  { name: "chatAudit", table: schema.chatAudit },
  { name: "sessionAudit", table: schema.sessionAudit },
];

type Row = Record<string, unknown>;

/** Rows as the backup file stores them: binary columns in base64, because JSON writes a Buffer as one number per byte. */
export function serializeRows(rows: readonly Row[]): Row[] {
  return rows.map((row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, Buffer.isBuffer(value) ? value.toString("base64") : value])));
}

/** Rows read from a backup file, with the values JSON cannot carry (dates and binary columns) turned back into what Drizzle inserts. */
export function reviveRows(table: PgTable, rows: readonly unknown[]): InferInsertModel<PgTable>[] {
  const columns = Object.entries(getTableColumns(table));

  return rows.map((row) => {
    const revived: Row = { ...(row as Row) };

    for (const [key, column] of columns) {
      const value = revived[key];

      if (column.dataType === "date" && typeof value === "string") {
        revived[key] = new Date(value);
      } else if (column.getSQLType() === "bytea" && value !== null && value !== undefined) {
        // Files written before base64 hold the JSON form of a Buffer.
        revived[key] = typeof value === "string" ? Buffer.from(value, "base64") : Buffer.from((value as { data: number[] }).data);
      }
    }

    return revived;
  });
}

/** `componentes` references itself: a parent must not land in a later batch than its children. Other tables keep their order. */
export function parentsFirst<T>(rows: readonly T[]): T[] {
  const pending = new Map(rows.map((row) => [(row as Row).id, row]));
  const sorted: T[] = [];

  const visit = (row: T) => {
    const { id, padreId } = row as Row;

    if (!pending.delete(id)) {
      return;
    }

    const parent = pending.get(padreId);

    if (parent) {
      visit(parent);
    }

    sorted.push(row);
  };

  rows.forEach(visit);

  return sorted;
}

/** PostgreSQL's limit of bind parameters in one statement. */
const MAX_BIND_PARAMETERS = 65_535;

/** The rows split so that each insert stays within the limit. */
export function inBatches<T>(table: PgTable, rows: readonly T[]): T[][] {
  const size = Math.floor(MAX_BIND_PARAMETERS / Object.keys(getTableColumns(table)).length);

  return Array.from({ length: Math.ceil(rows.length / size) }, (_, index) => rows.slice(index * size, (index + 1) * size));
}
