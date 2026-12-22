import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { Inject, Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { getTableColumns } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/database.module";
import * as schema from "../../../database/schema/index";
import { uploadsDir } from "../../../shared/uploads/uploads-dir";

/**
 * Every table of the database, parents before children: a restore inserts in this order and deletes in the reverse one.
 * The integration spec fails when the schema has a table this list lacks.
 */
const TABLAS = {
  usuarios: schema.usuarios,
  personas: schema.personas,
  modulos: schema.modulos,
  formularios: schema.formularios,
  componentes: schema.componentes,
  personaComponentes: schema.personaComponentes,
  sesiones: schema.sesiones,
  empresas: schema.empresas,
  vacantes: schema.vacantes,
  cvVersions: schema.cvVersions,
  applications: schema.applications,
  hitos: schema.hitos,
  feedback: schema.feedback,
  recordatorios: schema.recordatorios,
  conversaciones: schema.conversaciones,
  mensajes: schema.mensajes,
  suscripciones: schema.suscripciones,
  suscripcionCoincidencias: schema.suscripcionCoincidencias,
  notificaciones: schema.notificaciones,
  preferenciasNotificacion: schema.preferenciasNotificacion,
} satisfies Record<string, PgTable>;

type NombreTabla = keyof typeof TABLAS;
type BackupData = Record<NombreTabla, unknown[]>;

const NOMBRES_TABLAS = Object.keys(TABLAS) as NombreTabla[];
/** PostgreSQL takes at most 65535 parameters in one statement. */
const FILAS_POR_INSERT = 1000;

export interface BackupSnapshotMetadata {
  id: string;
  createdAt: string;
  schemaVersion: string;
  tables: Record<string, number>;
  uploadsBackedUp: boolean;
  checksumSha256: string;
}

export interface BackupFileArtifact {
  fileName: string;
  filePath: string;
  sizeBytes: number;
  metadata: BackupSnapshotMetadata;
}

export interface BackupVerificationResult {
  valid: boolean;
  fileName: string;
  reason?: string;
  metadata?: BackupSnapshotMetadata;
}

export interface RestoreResult {
  restoredFrom: string;
  restoredAt: string;
  restoredTables: Record<string, number>;
  restoredUploads: boolean;
}

export interface BackupPayload {
  metadata: BackupSnapshotMetadata;
  data: BackupData;
  uploadsFiles?: Array<{
    relativePath: string;
    base64Content: string;
  }>;
}

type Fila = Record<string, unknown>;

/** JSON turned dates and binary files into text and objects; the table's columns say which ones to turn back. */
function revivirFilas(tabla: PgTable, filas: unknown[]): Fila[] {
  const columnas = Object.entries(getTableColumns(tabla));

  return (filas as Fila[]).map((fila) => {
    const revivida = { ...fila };

    for (const [nombre, columna] of columnas) {
      const valor = fila[nombre];

      if (columna.dataType === "date" && typeof valor === "string") {
        revivida[nombre] = new Date(valor);
      } else if (columna.getSQLType() === "bytea" && valor) {
        revivida[nombre] = Buffer.from((valor as { data: number[] }).data);
      }
    }

    return revivida;
  });
}

/** A node of the permission tree references its parent, which has to be inserted first. */
function ordenarPorPadre(filas: Fila[]): Fila[] {
  const porId = new Map(filas.map((fila) => [fila.id, fila]));
  const profundidad = (fila: Fila): number => {
    const padre = fila.padreId ? porId.get(fila.padreId) : undefined;

    return padre ? profundidad(padre) + 1 : 0;
  };

  return filas.some((fila) => fila.padreId) ? [...filas].sort((a, b) => profundidad(a) - profundidad(b)) : filas;
}

@Injectable()
export class DrizzleBackupService {
  private readonly logger = new Logger(DrizzleBackupService.name);
  private readonly maxBackups = Number(process.env.BACKUP_RETENTION_COUNT ?? 7);
  private readonly backupRootDir: string;
  private readonly uploadsRootDir: string;

  constructor(
    @Inject(DRIZZLE)
    private readonly db: Database,
  ) {
    this.backupRootDir = resolve(process.env.BACKUP_DIR ?? join(process.cwd(), "backups"));
    this.uploadsRootDir = uploadsDir();
  }

  ensureBackupDir(): string {
    if (!existsSync(this.backupRootDir)) {
      mkdirSync(this.backupRootDir, { recursive: true });
    }
    return this.backupRootDir;
  }

  private collectUploadsFiles(): Array<{
    relativePath: string;
    base64Content: string;
  }> {
    if (!existsSync(this.uploadsRootDir)) {
      return [];
    }

    const results: Array<{ relativePath: string; base64Content: string }> = [];

    const walk = (currentDir: string) => {
      for (const entry of readdirSync(currentDir, { withFileTypes: true })) {
        const fullPath = join(currentDir, entry.name);
        if (entry.isDirectory()) {
          walk(fullPath);
        } else if (entry.isFile()) {
          const relativePath = fullPath.slice(this.uploadsRootDir.length).replace(/^[/\\]+/, "");
          results.push({
            relativePath,
            base64Content: readFileSync(fullPath).toString("base64"),
          });
        }
      }
    };

    walk(this.uploadsRootDir);
    return results;
  }

  private restoreUploadsFiles(files: Array<{ relativePath: string; base64Content: string }> = []): boolean {
    if (!existsSync(this.uploadsRootDir)) {
      mkdirSync(this.uploadsRootDir, { recursive: true });
    }

    for (const file of files) {
      const safeRelative = file.relativePath.replace(/^(\.\.[/\\])+/, "");
      const targetPath = resolve(this.uploadsRootDir, safeRelative);
      if (!targetPath.startsWith(this.uploadsRootDir)) {
        continue;
      }
      const targetDir = join(targetPath, "..");
      if (!existsSync(targetDir)) {
        mkdirSync(targetDir, { recursive: true });
      }
      writeFileSync(targetPath, Buffer.from(file.base64Content, "base64"));
    }

    return true;
  }

  async createBackup(includeUploads = true): Promise<BackupFileArtifact> {
    const dir = this.ensureBackupDir();

    // One snapshot for every table: a row written meanwhile cannot appear without the row it references.
    const data = await this.db.transaction(
      async (tx) => {
        const filas = {} as BackupData;

        for (const nombre of NOMBRES_TABLAS) {
          filas[nombre] = await tx.select().from(TABLAS[nombre] as PgTable);
        }

        return filas;
      },
      { isolationLevel: "repeatable read", accessMode: "read only" },
    );

    const uploadsFiles = includeUploads ? this.collectUploadsFiles() : [];

    const tables: Record<string, number> = Object.fromEntries(Object.entries(data).map(([key, rows]) => [key, rows.length]));

    const canonicalBody = JSON.stringify({ data, uploadsFiles });
    const checksumSha256 = createHash("sha256").update(canonicalBody).digest("hex");

    const now = new Date();
    const id = randomUUID();
    const timestamp = now.toISOString().replace(/[:.]/g, "-");
    const fileName = `jobbranch-backup-${timestamp}-${id.slice(0, 8)}.json`;
    const filePath = join(dir, fileName);

    const payload: BackupPayload = {
      metadata: {
        id,
        createdAt: now.toISOString(),
        schemaVersion: "drizzle-jobbranch-v1",
        tables,
        uploadsBackedUp: includeUploads,
        checksumSha256,
      },
      data,
      uploadsFiles,
    };

    writeFileSync(filePath, JSON.stringify(payload, null, 2), "utf8");
    const stats = statSync(filePath);

    return {
      fileName,
      filePath,
      sizeBytes: stats.size,
      metadata: payload.metadata,
    };
  }

  verifyBackup(fileNameOrPath: string): BackupVerificationResult {
    const safeName = basename(fileNameOrPath);
    const filePath = join(this.ensureBackupDir(), safeName);

    if (!existsSync(filePath)) {
      return {
        valid: false,
        fileName: safeName,
        reason: "El archivo de respaldo no existe.",
      };
    }

    const stats = statSync(filePath);
    if (stats.size === 0) {
      return {
        valid: false,
        fileName: safeName,
        reason: "El archivo de respaldo está vacío (0 bytes).",
      };
    }

    try {
      const parsed = JSON.parse(readFileSync(filePath, "utf8")) as BackupPayload;
      if (!parsed?.metadata || !parsed?.data) {
        return {
          valid: false,
          fileName: safeName,
          reason: "Estructura de respaldo inválida.",
        };
      }

      const canonicalBody = JSON.stringify({
        data: parsed.data,
        uploadsFiles: parsed.uploadsFiles ?? [],
      });
      const recomputedHash = createHash("sha256").update(canonicalBody).digest("hex");

      if (recomputedHash !== parsed.metadata.checksumSha256) {
        return {
          valid: false,
          fileName: safeName,
          reason: "El checksum SHA-256 no coincide: archivo alterado o corrupto.",
          metadata: parsed.metadata,
        };
      }

      return {
        valid: true,
        fileName: safeName,
        metadata: parsed.metadata,
      };
    } catch {
      return {
        valid: false,
        fileName: safeName,
        reason: "No se pudo parsear el archivo JSON de respaldo.",
      };
    }
  }

  listBackups(): Array<{
    fileName: string;
    sizeBytes: number;
    modifiedAt: string;
  }> {
    const dir = this.ensureBackupDir();
    return readdirSync(dir)
      .filter((name) => name.endsWith(".json"))
      .map((fileName) => {
        const stats = statSync(join(dir, fileName));
        return {
          fileName,
          sizeBytes: stats.size,
          modifiedAt: stats.mtime.toISOString(),
        };
      })
      .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
  }

  async restoreBackup(fileNameOrPath: string): Promise<RestoreResult> {
    const verification = this.verifyBackup(fileNameOrPath);
    if (!verification.valid) {
      throw new Error(`No se puede restaurar el respaldo '${verification.fileName}': ${verification.reason}`);
    }

    const safeName = basename(fileNameOrPath);
    const filePath = join(this.ensureBackupDir(), safeName);
    const payload = JSON.parse(readFileSync(filePath, "utf8")) as BackupPayload;
    const d = payload.data;

    await this.db.transaction(async (tx) => {
      for (const nombre of [...NOMBRES_TABLAS].reverse()) {
        await tx.delete(TABLAS[nombre]);
      }

      for (const nombre of NOMBRES_TABLAS) {
        // A backup older than a table simply does not have it.
        const filas = ordenarPorPadre(revivirFilas(TABLAS[nombre], d[nombre] ?? []));

        for (let i = 0; i < filas.length; i += FILAS_POR_INSERT) {
          await tx.insert(TABLAS[nombre] as PgTable).values(filas.slice(i, i + FILAS_POR_INSERT));
        }
      }
    });

    const restoredUploads = payload.uploadsFiles ? this.restoreUploadsFiles(payload.uploadsFiles) : false;

    return {
      restoredFrom: safeName,
      restoredAt: new Date().toISOString(),
      restoredTables: payload.metadata.tables,
      restoredUploads,
    };
  }

  deleteBackup(fileNameOrPath: string): boolean {
    const safeName = basename(fileNameOrPath);
    const filePath = join(this.ensureBackupDir(), safeName);
    if (!existsSync(filePath)) {
      return false;
    }
    rmSync(filePath, { force: true });
    return true;
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM, {
    timeZone: "America/Argentina/Buenos_Aires",
  })
  async handleScheduledBackup(): Promise<void> {
    try {
      const artifact = await this.createBackup(true);
      const deletedCount = this.pruneOldBackups();
      this.logger.log(`Backup automático generado: ${artifact.fileName} (${artifact.sizeBytes} bytes). Eliminados por rotación: ${deletedCount}.`);
    } catch (error) {
      this.logger.error("Error al ejecutar el backup automático", error);
    }
  }

  pruneOldBackups(keepLatest = this.maxBackups): number {
    const backups = this.listBackups();
    const toDelete = backups.slice(keepLatest);

    for (const old of toDelete) {
      this.deleteBackup(old.fileName);
    }

    return toDelete.length;
  }
}
