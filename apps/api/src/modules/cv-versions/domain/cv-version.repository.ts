import type { CvVersion, CvVersionEstado, CvVersionRendimiento, UpdateCvVersionInput } from "@repo/models";

export const CV_VERSION_REPOSITORY = Symbol("CV_VERSION_REPOSITORY");

export type CvVersionRecord = Omit<CvVersion, "rendimiento">;

export interface CreateCvVersionParams {
  usuarioId: string;
  name: string;
  focus: string;
  tags: string[];
  cartaPresentacion?: string;
}

export interface UpdateCvFileParams {
  buffer: Buffer;
  sizeBytes: number;
  nombre: string;
  tipo: string;
  estado: CvVersionEstado;
}

/** A stored CV file as it was uploaded. */
export interface CvFile {
  nombre: string;
  /** Its MIME type. */
  tipo: string;
  contenido: Buffer;
}

/** Speaks plain values: the implementation encrypts the file and the cover letter (ADR-0102). */
export interface CvVersionRepository {
  findAllByUser(usuarioId: string): Promise<CvVersionRecord[]>;
  findById(id: string, usuarioId: string): Promise<CvVersionRecord | null>;
  create(params: CreateCvVersionParams): Promise<CvVersionRecord>;
  /** Null when the change touches a frozen field and the version has an Application by the time it is written. */
  update(id: string, usuarioId: string, input: UpdateCvVersionInput): Promise<CvVersionRecord | null>;
  /** Null when the version has an Application by the time the file is written. */
  updateFile(id: string, usuarioId: string, params: UpdateCvFileParams): Promise<CvVersionRecord | null>;
  /** The stored file, decrypted; null when the version is not the Usuario's or has no file. */
  findFile(id: string, usuarioId: string): Promise<CvFile | null>;
  setOutputProfile(id: string, usuarioId: string): Promise<CvVersionRecord>;
  setSnapshotVacante(id: string, usuarioId: string, vacanteId: string): Promise<CvVersionRecord>;
  archive(id: string, usuarioId: string): Promise<CvVersionRecord>;
  unarchive(id: string, usuarioId: string): Promise<CvVersionRecord>;
  computeRendimiento(cvVersionId: string): Promise<CvVersionRendimiento>;
}
