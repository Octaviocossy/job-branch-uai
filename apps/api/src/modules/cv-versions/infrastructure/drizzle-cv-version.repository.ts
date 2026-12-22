import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { CvVersionEstado, CvVersionRendimiento, UpdateCvVersionInput } from "@repo/models";
import { and, eq, inArray } from "drizzle-orm";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/database.module";
import type { DbClient } from "../../../database/db-client";
import { applications, cvVersions, hitos } from "../../../database/schema/index";
import { Cipher } from "../../../shared/crypto/cipher";
import { tocaCamposCongelados } from "../domain/campos-congelados";
import type { CreateCvVersionParams, CvFile, CvVersionRecord, CvVersionRepository, UpdateCvFileParams } from "../domain/cv-version.repository";

// Every column but `archivo_cv`, which only `findFile` reads: a list must not load 10 MB per row.
const columns = {
  id: cvVersions.id,
  name: cvVersions.name,
  focus: cvVersions.focus,
  tags: cvVersions.tags,
  esPerfilSalida: cvVersions.esPerfilSalida,
  estado: cvVersions.estado,
  tamanioBytes: cvVersions.tamanioBytes,
  createdAt: cvVersions.createdAt,
  snapshotVacanteId: cvVersions.snapshotVacanteId,
  archivoNombre: cvVersions.archivoNombre,
  cartaPresentacion: cvVersions.cartaPresentacion,
};

type CvVersionRow = Pick<typeof cvVersions.$inferSelect, keyof typeof columns>;

@Injectable()
export class DrizzleCvVersionRepository implements CvVersionRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly cipher: Cipher,
  ) {}

  async findAllByUser(usuarioId: string): Promise<CvVersionRecord[]> {
    const rows = await this.db.select(columns).from(cvVersions).where(eq(cvVersions.usuarioId, usuarioId));

    return rows.map((row) => this.toRecord(row));
  }

  async findById(id: string, usuarioId: string): Promise<CvVersionRecord | null> {
    const [row] = await this.db.select(columns).from(cvVersions).where(this.propia(id, usuarioId));

    return row ? this.toRecord(row) : null;
  }

  async create(params: CreateCvVersionParams): Promise<CvVersionRecord> {
    const [row] = await this.db
      .insert(cvVersions)
      .values({
        usuarioId: params.usuarioId,
        name: params.name,
        focus: params.focus,
        tags: params.tags,
        cartaPresentacion: params.cartaPresentacion && this.cipher.encryptText(params.cartaPresentacion),
        esPerfilSalida: false,
        estado: "borrador",
      })
      .returning(columns);

    if (!row) {
      throw new Error("Failed to create cv version");
    }

    return this.toRecord(row);
  }

  async update(id: string, usuarioId: string, input: UpdateCvVersionInput): Promise<CvVersionRecord | null> {
    const { cartaPresentacion, ...cambios } = input;

    return this.db.transaction(async (tx) => {
      if (tocaCamposCongelados(input) && (await this.bloquearYVerSiEstaEnUso(tx, id, usuarioId))) {
        return null;
      }

      const [row] = await tx
        .update(cvVersions)
        // Drizzle leaves alone the columns whose value is undefined; null removes the letter.
        .set({ ...cambios, cartaPresentacion: cartaPresentacion && this.cipher.encryptText(cartaPresentacion) })
        .where(this.propia(id, usuarioId))
        .returning(columns);

      return this.exigir(row, id);
    });
  }

  async updateFile(id: string, usuarioId: string, params: UpdateCvFileParams): Promise<CvVersionRecord | null> {
    return this.db.transaction(async (tx) => {
      if (await this.bloquearYVerSiEstaEnUso(tx, id, usuarioId)) {
        return null;
      }

      const [row] = await tx
        .update(cvVersions)
        .set({
          archivoCv: this.cipher.encrypt(params.buffer),
          archivoNombre: params.nombre,
          archivoTipo: params.tipo,
          // The size of the plain file, which is what the 10 MB limit is about (invariant 6).
          tamanioBytes: params.sizeBytes,
          estado: params.estado,
        })
        .where(this.propia(id, usuarioId))
        .returning(columns);

      return this.exigir(row, id);
    });
  }

  /**
   * Locks the version until the transaction ends and says whether an Application already uses it (invariant 27). None
   * can be opened with it meanwhile: the foreign key of `applications.cv_version_id` waits for this lock.
   */
  private async bloquearYVerSiEstaEnUso(tx: DbClient, id: string, usuarioId: string): Promise<boolean> {
    await tx.select({ id: cvVersions.id }).from(cvVersions).where(this.propia(id, usuarioId)).for("update");
    const [rama] = await tx.select({ id: applications.id }).from(applications).where(eq(applications.cvVersionId, id)).limit(1);

    return rama !== undefined;
  }

  async findFile(id: string, usuarioId: string): Promise<CvFile | null> {
    const [row] = await this.db
      .select({ nombre: cvVersions.archivoNombre, tipo: cvVersions.archivoTipo, contenido: cvVersions.archivoCv })
      .from(cvVersions)
      .where(this.propia(id, usuarioId));

    // A file stored before it had a name was never encrypted, so it cannot be opened.
    if (!row?.nombre || !row.tipo || !row.contenido) {
      return null;
    }

    return { nombre: row.nombre, tipo: row.tipo, contenido: this.cipher.decrypt(row.contenido) };
  }

  async setOutputProfile(id: string, usuarioId: string): Promise<CvVersionRecord> {
    return this.db.transaction(async (tx) => {
      await tx
        .update(cvVersions)
        .set({ esPerfilSalida: false, estado: "disponible" })
        .where(and(eq(cvVersions.usuarioId, usuarioId), eq(cvVersions.esPerfilSalida, true)));

      const [row] = await tx.update(cvVersions).set({ esPerfilSalida: true, estado: "seleccionado_salida" }).where(this.propia(id, usuarioId)).returning(columns);

      return this.exigir(row, id);
    });
  }

  async setSnapshotVacante(id: string, usuarioId: string, vacanteId: string): Promise<CvVersionRecord> {
    const [row] = await this.db.update(cvVersions).set({ snapshotVacanteId: vacanteId }).where(this.propia(id, usuarioId)).returning(columns);

    return this.exigir(row, id);
  }

  async archive(id: string, usuarioId: string): Promise<CvVersionRecord> {
    const [row] = await this.db.update(cvVersions).set({ estado: "archivado", esPerfilSalida: false }).where(this.propia(id, usuarioId)).returning(columns);

    return this.exigir(row, id);
  }

  async unarchive(id: string, usuarioId: string): Promise<CvVersionRecord> {
    const [row] = await this.db.update(cvVersions).set({ estado: "disponible" }).where(this.propia(id, usuarioId)).returning(columns);

    return this.exigir(row, id);
  }

  async computeRendimiento(cvVersionId: string): Promise<CvVersionRendimiento> {
    const relatedApplications = await this.db.select({ id: applications.id }).from(applications).where(eq(applications.cvVersionId, cvVersionId));

    if (relatedApplications.length === 0) {
      return { applications: 0, interviews: 0 };
    }

    const applicationIds = relatedApplications.map((application) => application.id);
    const interviewRows = await this.db
      .selectDistinct({ ramaId: hitos.ramaId })
      .from(hitos)
      .where(and(inArray(hitos.ramaId, applicationIds), eq(hitos.status, "Entrevista Técnica")));

    return { applications: relatedApplications.length, interviews: interviewRows.length };
  }

  /** The version of that id, when it is the Usuario's. */
  private propia(id: string, usuarioId: string) {
    return and(eq(cvVersions.id, id), eq(cvVersions.usuarioId, usuarioId));
  }

  private exigir(row: CvVersionRow | undefined, id: string): CvVersionRecord {
    if (!row) {
      throw new NotFoundException(`CV version ${id} not found`);
    }

    return this.toRecord(row);
  }

  private toRecord(row: CvVersionRow): CvVersionRecord {
    return {
      id: row.id,
      name: row.name,
      focus: row.focus,
      tags: row.tags,
      esPerfilSalida: row.esPerfilSalida,
      estado: row.estado as CvVersionEstado,
      tamanioBytes: row.tamanioBytes ?? 0,
      createdAt: row.createdAt.toISOString().slice(0, 10),
      snapshotVacanteId: row.snapshotVacanteId ?? null,
      archivoNombre: row.archivoNombre,
      cartaPresentacion: row.cartaPresentacion === null ? null : this.cipher.decryptText(row.cartaPresentacion),
    };
  }
}
