import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeTestDb, truncateAll } from "../../../../test/setup/db";
import * as schema from "../../../database/schema/index";
import { RestoreFailedError } from "../domain/errors/backup.errors";
import { BACKUP_TABLES } from "./backup-tables";
import { type BackupPayload, DrizzleBackupService } from "./drizzle-backup.service";

const MODULO = "0d5b3c1e-6a7f-4b8c-9d0e-1f2a3b4c5d01";
const FORMULARIO = "0d5b3c1e-6a7f-4b8c-9d0e-1f2a3b4c5d02";
const RAIZ = "0d5b3c1e-6a7f-4b8c-9d0e-1f2a3b4c5d03";
const SUBGRUPO = "0d5b3c1e-6a7f-4b8c-9d0e-1f2a3b4c5d04";
const ACCION = "0d5b3c1e-6a7f-4b8c-9d0e-1f2a3b4c5d05";

describe("DrizzleBackupService", () => {
  const { pool, db } = makeTestDb();
  const cvBytes = randomBytes(200_000);
  let carpeta: string;
  let uploads: string;
  let service: DrizzleBackupService;

  async function first<T>(insert: Promise<T[]>): Promise<T> {
    const [row] = await insert;

    if (!row) {
      throw new Error("insert returned no row");
    }

    return row;
  }

  /** `truncateAll` leaves the matrix catalog alone, so the rows this spec adds to it are its own to remove. */
  async function limpiar() {
    await truncateAll(db);
    for (const id of [ACCION, SUBGRUPO, RAIZ]) {
      await db.delete(schema.componentes).where(eq(schema.componentes.id, id));
    }
    await db.delete(schema.formularios).where(eq(schema.formularios.id, FORMULARIO));
    await db.delete(schema.modulos).where(eq(schema.modulos.id, MODULO));
  }

  /** At least one row in every table. */
  async function sembrar() {
    const usuario = await first(db.insert(schema.usuarios).values({ email: "ana@example.com", nombreCompleto: "Ana", passwordHash: "not-a-real-hash" }).returning());
    const persona = await first(
      db
        .insert(schema.personas)
        .values({ usuarioId: usuario.id, tipo: "postulante", habilidadesMaster: ["ts", "sql"] })
        .returning(),
    );
    await db.insert(schema.modulos).values({ id: MODULO, nombre: "Módulo de prueba" });
    await db.insert(schema.formularios).values({ id: FORMULARIO, nombre: "Formulario de prueba", moduloId: MODULO });
    await db.insert(schema.componentes).values({ id: RAIZ, tipo: "grupo", nombre: "Raíz de prueba" });
    await db.insert(schema.componentes).values({ id: SUBGRUPO, tipo: "grupo", nombre: "Subgrupo de prueba", padreId: RAIZ });
    await db.insert(schema.componentes).values({ id: ACCION, tipo: "accion", nombre: "Acción", codigoAccion: "prueba.respaldo", formularioId: FORMULARIO, padreId: SUBGRUPO });
    await db.insert(schema.personaComponentes).values({ personaId: persona.id, componenteId: RAIZ });
    await db.insert(schema.sesiones).values({ usuarioId: usuario.id, tokenJWT: "token-hash", fechaExpiracion: new Date("2027-01-01T00:00:00Z") });
    const empresa = await first(db.insert(schema.empresas).values({ nombre: "Empresa", industria: "Software" }).returning());
    const vacante = await first(db.insert(schema.vacantes).values({ titulo: "Dev", descripcion: "Dev", rangoSalarial: "1-2", empresaId: empresa.id }).returning());
    const cv = await first(
      db.insert(schema.cvVersions).values({ usuarioId: usuario.id, name: "CV", focus: "Full", estado: "disponible", archivoCv: cvBytes, tamanioBytes: cvBytes.length }).returning(),
    );
    await db.insert(schema.cvVersions).values({ usuarioId: usuario.id, name: "Borrador", focus: "Full", estado: "borrador" });
    const application = await first(
      db
        .insert(schema.applications)
        .values({
          usuarioId: usuario.id,
          vacanteId: vacante.id,
          cvVersionId: cv.id,
          status: "Enviado",
          appliedDate: "2026-12-01",
          lastUpdated: "2026-12-02",
        })
        .returning(),
    );
    const hito = await first(db.insert(schema.hitos).values({ ramaId: application.id, tipo: "Postulación", date: "2026-12-01", status: "Enviado" }).returning());
    const textos = { fortalezas: "Bien", debilidades: "Poco", veredicto: "Avanza" };
    await db.insert(schema.feedback).values({ hitoId: hito.id, fechaEntrevista: "2026-12-03", tipoEntrevista: "Entrevista Técnica", scoreTecnico: 4, scoreCultura: 5, ...textos });
    await db.insert(schema.recordatorios).values({ ramaId: application.id, fechaVencimiento: "2026-12-30" });
    const conversacion = await first(db.insert(schema.conversaciones).values({ applicationId: application.id }).returning());
    await db.insert(schema.mensajes).values({ conversacionId: conversacion.id, usuarioId: usuario.id, contenido: "hola", leidoAt: new Date() });
    const publicada = await first(
      db
        .insert(schema.vacantes)
        .values({
          titulo: "Backend",
          descripcion: "API",
          tecnologiasRequeridas: ["Node.js"],
          rangoSalarial: "No especificado",
          empresaId: empresa.id,
          recruiterUsuarioId: usuario.id,
          estado: "Publicada",
          modalidad: "Remoto",
          seniority: "Senior",
          fechaPublicacion: new Date("2026-12-01T12:00:00Z"),
          fechaVencimiento: "2099-01-01",
        })
        .returning(),
    );
    const suscripcion = await first(
      db
        .insert(schema.suscripciones)
        .values({ usuarioId: usuario.id, tecnologias: ["Node.js"], estado: "Activa" })
        .returning(),
    );
    await db.insert(schema.suscripcionCoincidencias).values({ suscripcionId: suscripcion.id, vacanteId: publicada.id });
    await db.insert(schema.notificaciones).values({
      usuarioId: usuario.id,
      tipo: "NUEVA_VACANTE",
      titulo: "Nueva",
      mensaje: "Empresa",
      estado: "Entregada",
      tipoOrigen: "Vacante",
      idOrigen: publicada.id,
      claveEvento: publicada.id,
    });
    await db.insert(schema.preferenciasNotificacion).values({ usuarioId: usuario.id, tipo: "NUEVA_VACANTE", habilitada: false, recibirEmail: true, obligatoria: false });

    const plantilla = await first(
      db
        .insert(schema.plantillasTest)
        .values({
          titulo: "Backend",
          tecnologias: ["Node.js"],
          duracionMinutos: 45,
          puntajeAprobacion: 60,
          version: "1.0",
          activa: true,
          fechaPublicacion: new Date("2026-12-01T12:00:00Z"),
          familiaId: RAIZ,
        })
        .returning(),
    );
    const pregunta = await first(
      db
        .insert(schema.preguntas)
        .values({ plantillaId: plantilla.id, tipo: "codigo", enunciado: "Debounce", puntaje: 100, orden: 0, lenguaje: "TypeScript", rubrica: "Rubrica" })
        .returning(),
    );
    await db.insert(schema.opcionesRespuesta).values({ preguntaId: pregunta.id, texto: "Una", esCorrecta: true, orden: 0 });
    const evaluacion = await first(
      db
        .insert(schema.evaluacionesTecnicas)
        .values({
          ramaId: application.id,
          plantillaId: plantilla.id,
          recruiterUsuarioId: usuario.id,
          fechaAsignacion: new Date("2026-12-02T12:00:00Z"),
          fechaLimite: new Date("2027-01-01T00:00:00Z"),
          estado: "Corregida",
          puntajeMaximo: 100,
          puntajeObtenido: 70,
          aprobada: true,
        })
        .returning(),
    );
    const respuesta = await first(
      db
        .insert(schema.respuestasCandidato)
        .values({ evaluacionId: evaluacion.id, preguntaId: pregunta.id, contenido: "codigo", fechaRespuesta: new Date("2026-12-02T13:00:00Z") })
        .returning(),
    );
    await db
      .insert(schema.correccionesManuales)
      .values({ respuestaId: respuesta.id, evaluadorUsuarioId: usuario.id, fechaCorreccion: new Date("2026-12-02T14:00:00Z"), observaciones: "cifrado", puntajeAjustado: 70 });
    await db.insert(schema.resultadosTecnologia).values({ evaluacionId: evaluacion.id, tecnologia: "Node.js", puntajeObtenido: 70, puntajeMaximo: 100, aprobada: true });
    await db.insert(schema.recordatorios).values({ ramaId: application.id, fechaVencimiento: "2026-12-31", evaluacionId: evaluacion.id });
    await db.insert(schema.branchAudit).values({
      branchId: application.id,
      actorUserId: usuario.id,
      action: "HITO_ADDED",
      beforeSnapshot: { status: "Enviado", lastUpdated: "2026-12-01", techStack: ["Node.js"], location: null },
      afterSnapshot: { status: "RRHH", lastUpdated: "2026-12-02" },
    });
    await db.insert(schema.sessionAudit).values({ usuarioId: usuario.id, email: usuario.email, action: "LOGIN" });
    await db.insert(schema.chatAudit).values({ branchId: application.id, actorUserId: usuario.id, action: "MESSAGE_SENT", messageCount: 1 });

    mkdirSync(join(uploads, "chat", application.id), { recursive: true });
    writeFileSync(join(uploads, "chat", application.id, "adjunto.png"), "imagen");

    return { usuarioId: usuario.id, adjunto: join(uploads, "chat", application.id, "adjunto.png") };
  }

  /** Every row of every table, in an order that does not depend on when it was written. */
  async function contenido() {
    const tablas: Record<string, string[]> = {};

    for (const { name, table } of BACKUP_TABLES) {
      tablas[name] = (await db.select().from(table)).map((row) => JSON.stringify(row)).sort();
    }

    return tablas;
  }

  async function estropear(usuarioId: string) {
    await db.delete(schema.mensajes);
    await db.update(schema.cvVersions).set({ archivoCv: Buffer.from("otro") });
    await db.update(schema.usuarios).set({ nombreCompleto: "Cambiado" }).where(eq(schema.usuarios.id, usuarioId));
    await db.insert(schema.usuarios).values({ email: "posterior@example.com", nombreCompleto: "Posterior" });
  }

  beforeEach(async () => {
    carpeta = mkdtempSync(join(tmpdir(), "backup-"));
    uploads = join(carpeta, "uploads");
    vi.stubEnv("BACKUP_DIR", join(carpeta, "backups"));
    vi.stubEnv("UPLOADS_DIR", uploads);
    service = new DrizzleBackupService(db);
    await limpiar();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(carpeta, { recursive: true, force: true });
  });

  afterAll(async () => {
    await limpiar();
    await pool.end();
  });

  it("restores every row, the CV bytes and the uploaded files", async () => {
    const { usuarioId, adjunto } = await sembrar();
    const antes = await contenido();
    expect(Object.entries(antes).filter(([, filas]) => filas.length === 0)).toEqual([]);

    const { fileName } = await service.createBackup();
    await estropear(usuarioId);
    rmSync(adjunto);
    expect(await contenido()).not.toEqual(antes);

    const resultado = await service.restoreBackup(fileName);

    expect(await contenido()).toEqual(antes);
    const [cv] = await db.select().from(schema.cvVersions).where(eq(schema.cvVersions.name, "CV"));
    expect(cv?.archivoCv?.equals(cvBytes)).toBe(true);
    expect(readFileSync(adjunto, "utf8")).toBe("imagen");
    expect(resultado.restoredUploads).toBe(true);
  });

  it("restores a backup made before the newer tables existed", async () => {
    await sembrar();
    const { fileName, filePath } = await service.createBackup();
    const payload = JSON.parse(readFileSync(filePath, "utf8")) as BackupPayload;
    for (const tabla of ["suscripciones", "suscripcionCoincidencias", "notificaciones", "preferenciasNotificacion"]) {
      delete payload.data[tabla];
    }
    payload.metadata.checksumSha256 = createHash("sha256")
      .update(JSON.stringify({ data: payload.data, uploadsFiles: payload.uploadsFiles }))
      .digest("hex");
    writeFileSync(filePath, JSON.stringify(payload));

    await service.restoreBackup(fileName);

    expect(await db.query.vacantes.findMany()).toHaveLength(2);
    expect(await db.query.notificaciones.findMany()).toEqual([]);
  });

  it("changes no table when the uploaded files cannot be written", async () => {
    const { usuarioId } = await sembrar();
    const { fileName } = await service.createBackup();
    await estropear(usuarioId);
    const estropeado = await contenido();
    // A file where the backup needs a folder.
    rmSync(uploads, { recursive: true });
    mkdirSync(uploads);
    writeFileSync(join(uploads, "chat"), "");

    await expect(service.restoreBackup(fileName)).rejects.toThrow(RestoreFailedError);

    expect(await contenido()).toEqual(estropeado);
    expect(
      await db
        .select()
        .from(schema.usuarios)
        .where(inArray(schema.usuarios.nombreCompleto, ["Cambiado", "Posterior"])),
    ).toHaveLength(2);
  });
});
