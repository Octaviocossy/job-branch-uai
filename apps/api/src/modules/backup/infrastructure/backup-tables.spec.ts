import { getTableName, is } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import * as schema from "../../../database/schema/index";
import { BACKUP_TABLES, inBatches, parentsFirst, reviveRows, serializeRows } from "./backup-tables";

const nombres = BACKUP_TABLES.map(({ table }) => getTableName(table));
const throughJson = (rows: unknown): unknown[] => JSON.parse(JSON.stringify(rows));

describe("BACKUP_TABLES", () => {
  it("lists every table of the schema once", () => {
    const delEsquema = Object.values<unknown>(schema)
      .filter((value): value is PgTable => is(value, PgTable))
      .map((table) => getTableName(table));

    expect([...nombres].sort()).toEqual(delEsquema.sort());
  });

  it("places every table after the ones it references", () => {
    const fueraDeOrden = BACKUP_TABLES.flatMap(({ table }, posicion) =>
      getTableConfig(table)
        .foreignKeys.map((foreignKey) => getTableName(foreignKey.reference().foreignTable))
        .filter((referida) => referida !== getTableName(table) && nombres.indexOf(referida) >= posicion)
        .map((referida) => `${getTableName(table)} comes before ${referida}`),
    );

    expect(fueraDeOrden).toEqual([]);
  });
});

describe("reviveRows", () => {
  const cv = Buffer.from([0, 1, 2, 250, 255]);
  const filas = [
    { id: "cv-1", name: "CV", archivoCv: cv, createdAt: new Date("2026-12-21T12:34:56.789Z"), tags: ["ts"] },
    { id: "cv-2", name: "Draft", archivoCv: null, createdAt: new Date("2026-12-20T00:00:00.000Z"), tags: [] },
  ];

  it("gives back the dates, binary columns and nulls that serializeRows wrote", () => {
    expect(reviveRows(schema.cvVersions, throughJson(serializeRows(filas)))).toEqual(filas);
  });

  it("reads the files written before binary columns were base64", () => {
    expect(reviveRows(schema.cvVersions, throughJson(filas))).toEqual(filas);
  });
});

describe("parentsFirst", () => {
  it("puts every parent before its children, over several levels, and keeps every row", () => {
    const filas = [
      { id: "accion", padreId: "subgrupo" },
      { id: "subgrupo", padreId: "raiz" },
      { id: "otra", padreId: null },
      { id: "raiz", padreId: null },
    ];

    expect(parentsFirst(filas).map((fila) => fila.id)).toEqual(["raiz", "subgrupo", "accion", "otra"]);
  });
});

describe("inBatches", () => {
  const mensajes = Array.from({ length: 25_000 }, (_, indice) => ({
    id: String(indice),
    conversacionId: "c1",
    usuarioId: "u1",
    contenido: "hola",
    createdAt: new Date(0),
    leidoAt: null,
  }));

  it("keeps every row in order", () => {
    const lotes = inBatches(schema.mensajes, mensajes);

    expect(lotes).toHaveLength(3);
    expect(lotes.flat()).toEqual(mensajes);
  });

  it("never exceeds the parameters PostgreSQL accepts in one statement", () => {
    const db = drizzle.mock({ schema });
    const [primero = []] = inBatches(schema.mensajes, mensajes);

    expect(db.insert(schema.mensajes).values(primero).toSQL().params.length).toBeLessThanOrEqual(65_535);
  });

  it("returns no batch for no rows", () => {
    expect(inBatches(schema.mensajes, [])).toEqual([]);
  });
});
