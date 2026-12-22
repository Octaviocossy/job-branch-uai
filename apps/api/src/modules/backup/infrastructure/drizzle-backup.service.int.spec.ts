import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq, getTableName, is } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { makeTestDb, truncateAll } from "../../../../test/setup/db";
import * as schema from "../../../database/schema/index";
import { type BackupPayload, DrizzleBackupService } from "./drizzle-backup.service";

const CV = Buffer.from([0, 1, 2, 250, 255]);

describe("DrizzleBackupService", () => {
  const { pool, db } = makeTestDb();
  const dir = mkdtempSync(join(tmpdir(), "jobbranch-backup-"));
  const moduloId = crypto.randomUUID();
  const formularioId = crypto.randomUUID();
  const accionId = crypto.randomUUID();
  const grupoId = crypto.randomUUID();
  let service: DrizzleBackupService;

  beforeAll(() => {
    vi.stubEnv("BACKUP_DIR", join(dir, "backups"));
    vi.stubEnv("UPLOADS_DIR", join(dir, "uploads"));
    service = new DrizzleBackupService(db);
  });

  beforeEach(async () => {
    await truncateAll(db);
  });

  afterAll(async () => {
    await truncateAll(db);
    await db.delete(schema.componentes).where(eq(schema.componentes.id, accionId));
    await db.delete(schema.componentes).where(eq(schema.componentes.id, grupoId));
    await db.delete(schema.formularios).where(eq(schema.formularios.id, formularioId));
    await db.delete(schema.modulos).where(eq(schema.modulos.id, moduloId));
    await pool.end();
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  async function sembrar() {
    await db.insert(schema.modulos).values({ id: moduloId, nombre: "Respaldo" }).onConflictDoNothing();
    await db.insert(schema.formularios).values({ id: formularioId, nombre: "Respaldo", moduloId }).onConflictDoNothing();
    await db.insert(schema.componentes).values({ id: grupoId, tipo: "grupo", nombre: "Grupo" }).onConflictDoNothing();
    await db
      .insert(schema.componentes)
      .values({ id: accionId, tipo: "accion", nombre: "Accion", codigoAccion: `test.${accionId}`, formularioId, padreId: grupoId })
      .onConflictDoNothing();

    const [usuario] = await db.insert(schema.usuarios).values({ email: "backup@jobbranch.dev", nombreCompleto: "Backup" }).returning();
    const usuarioId = usuario?.id ?? "";
    const [persona] = await db.insert(schema.personas).values({ usuarioId, tipo: "postulante", habilidadesMaster: [] }).returning();
    await db.insert(schema.personaComponentes).values({ personaId: persona?.id ?? "", componenteId: grupoId });
    await db.insert(schema.cvVersions).values({ usuarioId, name: "v1", focus: "General", estado: "disponible", archivoCv: CV });

    const [empresa] = await db.insert(schema.empresas).values({ nombre: "Acme", industria: "Tecnología" }).returning();
    const [vacante] = await db
      .insert(schema.vacantes)
      .values({
        titulo: "Backend",
        descripcion: "API",
        tecnologiasRequeridas: ["Node.js"],
        rangoSalarial: "No especificado",
        empresaId: empresa?.id,
        recruiterUsuarioId: usuarioId,
        estado: "Publicada",
        modalidad: "Remoto",
        seniority: "Senior",
        fechaPublicacion: new Date("2026-12-01T12:00:00.000Z"),
        fechaVencimiento: "2099-01-01",
      })
      .returning();
    const [suscripcion] = await db
      .insert(schema.suscripciones)
      .values({ usuarioId, tecnologias: ["Node.js"], estado: "Activa" })
      .returning();
    await db.insert(schema.suscripcionCoincidencias).values({ suscripcionId: suscripcion?.id ?? "", vacanteId: vacante?.id ?? "" });
    await db.insert(schema.notificaciones).values({
      usuarioId,
      tipo: "NUEVA_VACANTE",
      titulo: "Nueva",
      mensaje: "Acme",
      estado: "Entregada",
      tipoOrigen: "Vacante",
      idOrigen: vacante?.id ?? "",
      claveEvento: vacante?.id ?? "",
    });
    await db.insert(schema.preferenciasNotificacion).values({ usuarioId, tipo: "NUEVA_VACANTE", habilitada: false, recibirEmail: true, obligatoria: false });
  }

  it("covers every table of the schema", async () => {
    const { metadata } = await service.createBackup(false);
    const delEsquema = Object.entries(schema).filter(([, valor]) => is(valor, PgTable));

    expect(Object.keys(metadata.tables).sort()).toEqual(delEsquema.map(([nombre]) => nombre).sort());
    expect(delEsquema.map(([, tabla]) => getTableName(tabla as PgTable))).toHaveLength(new Set(Object.keys(metadata.tables)).size);
  });

  it("restores what was there, dates and files included, and removes what was not", async () => {
    await sembrar();
    const antes = await db.query.vacantes.findMany();
    const { fileName, metadata } = await service.createBackup();

    await db.update(schema.vacantes).set({ titulo: "Cambiado" });
    await db.insert(schema.usuarios).values({ email: "posterior@jobbranch.dev", nombreCompleto: "Posterior" });
    await service.restoreBackup(fileName);

    expect(await db.query.vacantes.findMany()).toEqual(antes);
    expect((await db.query.cvVersions.findMany())[0]?.archivoCv).toEqual(CV);
    expect(await db.query.usuarios.findMany()).toHaveLength(1);
    expect((await service.createBackup()).metadata.tables).toEqual(metadata.tables);
  });

  it("restores a backup made before the newer tables existed", async () => {
    await sembrar();
    const { fileName, filePath } = await service.createBackup();
    const { createHash } = await import("node:crypto");
    const payload = JSON.parse(readFileSync(filePath, "utf8")) as BackupPayload;
    const viejo = payload.data as Partial<BackupPayload["data"]>;
    delete viejo.suscripciones;
    delete viejo.suscripcionCoincidencias;
    delete viejo.notificaciones;
    delete viejo.preferenciasNotificacion;
    payload.metadata.checksumSha256 = createHash("sha256")
      .update(JSON.stringify({ data: payload.data, uploadsFiles: payload.uploadsFiles }))
      .digest("hex");
    writeFileSync(filePath, JSON.stringify(payload));

    await service.restoreBackup(fileName);

    expect(await db.query.vacantes.findMany()).toHaveLength(1);
    expect(await db.query.notificaciones.findMany()).toHaveLength(0);
  });
});
