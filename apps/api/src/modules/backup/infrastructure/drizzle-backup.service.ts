import { createHash, randomUUID } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, join, resolve } from "node:path";
import { Inject, Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/database.module";
import * as schema from "../../../database/schema/index";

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
  data: {
    usuarios: unknown[];
    personas: unknown[];
    modulos: unknown[];
    componentes: unknown[];
    personaComponentes: unknown[];
    formularios: unknown[];
    sesiones: unknown[];
    empresas: unknown[];
    vacantes: unknown[];
    cvVersions: unknown[];
    applications: unknown[];
    hitos: unknown[];
    feedback: unknown[];
    recordatorios: unknown[];
    conversaciones: unknown[];
    mensajes: unknown[];
  };
  uploadsFiles?: Array<{
    relativePath: string;
    base64Content: string;
  }>;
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
    this.backupRootDir = resolve(
      process.env.BACKUP_DIR ?? join(process.cwd(), "backups"),
    );
    this.uploadsRootDir = resolve(join(process.cwd(), "uploads"));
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
          const relativePath = fullPath
            .slice(this.uploadsRootDir.length)
            .replace(/^[/\\]+/, "");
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

  private restoreUploadsFiles(
    files: Array<{ relativePath: string; base64Content: string }> = [],
  ): boolean {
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

    const [
      usuarios,
      personas,
      modulos,
      componentes,
      personaComponentes,
      formularios,
      sesiones,
      empresas,
      vacantes,
      cvVersions,
      applications,
      hitos,
      feedback,
      recordatorios,
      conversaciones,
      mensajes,
    ] = await Promise.all([
      this.db.select().from(schema.usuarios),
      this.db.select().from(schema.personas),
      this.db.select().from(schema.modulos),
      this.db.select().from(schema.componentes),
      this.db.select().from(schema.personaComponentes),
      this.db.select().from(schema.formularios),
      this.db.select().from(schema.sesiones),
      this.db.select().from(schema.empresas),
      this.db.select().from(schema.vacantes),
      this.db.select().from(schema.cvVersions),
      this.db.select().from(schema.applications),
      this.db.select().from(schema.hitos),
      this.db.select().from(schema.feedback),
      this.db.select().from(schema.recordatorios),
      this.db.select().from(schema.conversaciones),
      this.db.select().from(schema.mensajes),
    ]);

    const data: BackupPayload["data"] = {
      usuarios,
      personas,
      modulos,
      componentes,
      personaComponentes,
      formularios,
      sesiones,
      empresas,
      vacantes,
      cvVersions,
      applications,
      hitos,
      feedback,
      recordatorios,
      conversaciones,
      mensajes,
    };

    const uploadsFiles = includeUploads ? this.collectUploadsFiles() : [];

    const tables: Record<string, number> = Object.fromEntries(
      Object.entries(data).map(([key, rows]) => [key, rows.length]),
    );

    const canonicalBody = JSON.stringify({ data, uploadsFiles });
    const checksumSha256 = createHash("sha256")
      .update(canonicalBody)
      .digest("hex");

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
      const parsed = JSON.parse(
        readFileSync(filePath, "utf8"),
      ) as BackupPayload;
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
      const recomputedHash = createHash("sha256")
        .update(canonicalBody)
        .digest("hex");

      if (recomputedHash !== parsed.metadata.checksumSha256) {
        return {
          valid: false,
          fileName: safeName,
          reason:
            "El checksum SHA-256 no coincide: archivo alterado o corrupto.",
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
      throw new Error(
        `No se puede restaurar el respaldo '${verification.fileName}': ${verification.reason}`,
      );
    }

    const safeName = basename(fileNameOrPath);
    const filePath = join(this.ensureBackupDir(), safeName);
    const payload = JSON.parse(readFileSync(filePath, "utf8")) as BackupPayload;
    const d = payload.data;

    await this.db.transaction(async (tx) => {
      // Borrado en orden inverso a dependencias (hijos -> padres)
      await tx.delete(schema.mensajes);
      await tx.delete(schema.conversaciones);
      await tx.delete(schema.recordatorios);
      await tx.delete(schema.feedback);
      await tx.delete(schema.hitos);
      await tx.delete(schema.applications);
      await tx.delete(schema.cvVersions);
      await tx.delete(schema.vacantes);
      await tx.delete(schema.empresas);
      await tx.delete(schema.sesiones);
      await tx.delete(schema.formularios);
      await tx.delete(schema.personaComponentes);
      await tx.delete(schema.componentes);
      await tx.delete(schema.modulos);
      await tx.delete(schema.personas);
      await tx.delete(schema.usuarios);

      // Inserción en orden de dependencias (padres -> hijos)
      if (d.usuarios.length > 0) {
        await tx
          .insert(schema.usuarios)
          .values(d.usuarios as Array<typeof schema.usuarios.$inferInsert>);
      }
      if (d.personas.length > 0) {
        await tx
          .insert(schema.personas)
          .values(d.personas as Array<typeof schema.personas.$inferInsert>);
      }
      if (d.modulos.length > 0) {
        await tx
          .insert(schema.modulos)
          .values(d.modulos as Array<typeof schema.modulos.$inferInsert>);
      }
      if (d.componentes.length > 0) {
        await tx
          .insert(schema.componentes)
          .values(
            d.componentes as Array<typeof schema.componentes.$inferInsert>,
          );
      }
      if (d.personaComponentes.length > 0) {
        await tx
          .insert(schema.personaComponentes)
          .values(
            d.personaComponentes as Array<
              typeof schema.personaComponentes.$inferInsert
            >,
          );
      }
      if (d.formularios.length > 0) {
        await tx
          .insert(schema.formularios)
          .values(
            d.formularios as Array<typeof schema.formularios.$inferInsert>,
          );
      }
      if (d.sesiones.length > 0) {
        await tx
          .insert(schema.sesiones)
          .values(d.sesiones as Array<typeof schema.sesiones.$inferInsert>);
      }
      if (d.empresas.length > 0) {
        await tx
          .insert(schema.empresas)
          .values(d.empresas as Array<typeof schema.empresas.$inferInsert>);
      }
      if (d.vacantes.length > 0) {
        await tx
          .insert(schema.vacantes)
          .values(d.vacantes as Array<typeof schema.vacantes.$inferInsert>);
      }
      if (d.cvVersions.length > 0) {
        await tx
          .insert(schema.cvVersions)
          .values(d.cvVersions as Array<typeof schema.cvVersions.$inferInsert>);
      }
      if (d.applications.length > 0) {
        await tx
          .insert(schema.applications)
          .values(
            d.applications as Array<typeof schema.applications.$inferInsert>,
          );
      }
      if (d.hitos.length > 0) {
        await tx
          .insert(schema.hitos)
          .values(d.hitos as Array<typeof schema.hitos.$inferInsert>);
      }
      if (d.feedback.length > 0) {
        await tx
          .insert(schema.feedback)
          .values(d.feedback as Array<typeof schema.feedback.$inferInsert>);
      }
      if (d.recordatorios.length > 0) {
        await tx
          .insert(schema.recordatorios)
          .values(
            d.recordatorios as Array<typeof schema.recordatorios.$inferInsert>,
          );
      }
      if (d.conversaciones.length > 0) {
        await tx
          .insert(schema.conversaciones)
          .values(
            d.conversaciones as Array<
              typeof schema.conversaciones.$inferInsert
            >,
          );
      }
      if (d.mensajes.length > 0) {
        await tx
          .insert(schema.mensajes)
          .values(d.mensajes as Array<typeof schema.mensajes.$inferInsert>);
      }
    });

    const restoredUploads = payload.uploadsFiles
      ? this.restoreUploadsFiles(payload.uploadsFiles)
      : false;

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
      this.logger.log(
        `Backup automático generado: ${artifact.fileName} (${artifact.sizeBytes} bytes). Eliminados por rotación: ${deletedCount}.`,
      );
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
