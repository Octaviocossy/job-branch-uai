import { randomUUID } from "node:crypto";
import { applications, cvVersions, empresas, usuarios, vacantes } from "../../src/database/schema/index";
import type { TestDatabase } from "./db";

/** The row an insert returned. */
function fila<T>([primera]: T[]): T {
  if (!primera) {
    throw new Error("Failed to seed a row");
  }

  return primera;
}

/**
 * One open branch in `Entrevista Técnica`, last updated long ago, with its two parties. A published one by default; an
 * external one has a Recruiter account that is no party to it.
 */
export async function sembrarRama(db: TestDatabase, { externa = false } = {}) {
  const cuenta = async (nombreCompleto: string) =>
    fila(
      await db
        .insert(usuarios)
        .values({ email: `${randomUUID()}@jobbranch.dev`, nombreCompleto })
        .returning(),
    );
  const postulante = await cuenta("Ana Pérez");
  const recruiter = await cuenta("Bruno Sosa");
  const empresa = fila(await db.insert(empresas).values({ nombre: "Acme", industria: "Software" }).returning());
  const vacante = fila(
    await db
      .insert(vacantes)
      .values({
        titulo: "Backend Engineer",
        descripcion: "API en Node.js",
        tecnologiasRequeridas: ["Node.js"],
        rangoSalarial: "No especificado",
        empresaId: empresa.id,
        ...(!externa && { recruiterUsuarioId: recruiter.id, estado: "Publicada" as const, fechaPublicacion: new Date(), fechaVencimiento: "2099-01-01" }),
      })
      .returning(),
  );
  const cv = fila(await db.insert(cvVersions).values({ usuarioId: postulante.id, name: "v1", focus: "General", estado: "disponible" }).returning());
  const rama = fila(
    await db
      .insert(applications)
      .values({
        usuarioId: postulante.id,
        recruiterUsuarioId: externa ? null : recruiter.id,
        vacanteId: vacante.id,
        cvVersionId: cv.id,
        status: "Entrevista Técnica",
        appliedDate: "2026-12-01",
        lastUpdated: "2026-12-01",
      })
      .returning(),
  );

  return { ramaId: rama.id, postulanteId: postulante.id, recruiterId: recruiter.id };
}
