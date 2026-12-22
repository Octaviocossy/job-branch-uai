import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { makeTestDb, truncateAll } from "../../../../test/setup/db";
import {
  applications,
  cvVersions,
  empresas,
  evaluacionesTecnicas,
  feedback,
  hitos,
  plantillasTest,
  resultadosTecnologia,
  usuarios,
  vacantes,
} from "../../../database/schema/index";
import { DrizzleAnalyticsReadRepository } from "./drizzle-analytics-read.repository";

describe("DrizzleAnalyticsReadRepository", () => {
  const { pool, db } = makeTestDb();
  const repo = new DrizzleAnalyticsReadRepository(db);
  let postulanteId: string;
  let recruiterId: string;
  let cvVersionId: string;
  /** A published branch of the Recruiter, one of a colleague, and an external one of the Postulante. */
  let propia: string;
  let delColega: string;
  let externa: string;

  afterAll(async () => {
    await pool.end();
  });

  beforeEach(async () => {
    await truncateAll(db);

    postulanteId = await seedUsuario("postulante@jobbranch.dev", "Ana Postulante");
    recruiterId = await seedUsuario("recruiter@jobbranch.dev", "Rita Recruiter");
    const colegaId = await seedUsuario("colega@jobbranch.dev", "Carlos Colega");

    const [cv] = await db.insert(cvVersions).values({ usuarioId: postulanteId, name: "v1", focus: "General", estado: "disponible" }).returning();

    if (!cv) {
      throw new Error("Failed to seed the CvVersion");
    }

    cvVersionId = cv.id;
    propia = await seedRama({ recruiterUsuarioId: recruiterId, falta: "Kubernetes", archived: true });
    delColega = await seedRama({ recruiterUsuarioId: colegaId, falta: "Java" });
    externa = await seedRama({ recruiterUsuarioId: null, falta: "AWS" });
  });

  async function seedUsuario(email: string, nombreCompleto: string) {
    const [usuario] = await db.insert(usuarios).values({ email, nombreCompleto }).returning();

    if (!usuario) {
      throw new Error(`Failed to seed user ${email}`);
    }

    return usuario.id;
  }

  /** A rejected branch whose one interview has a Feedback naming one missing skill. */
  async function seedRama({ recruiterUsuarioId, falta, archived = false }: { recruiterUsuarioId: string | null; falta: string; archived?: boolean }) {
    const [empresa] = await db.insert(empresas).values({ nombre: falta, industria: "Software" }).returning();

    if (!empresa) {
      throw new Error("Failed to seed the empresa");
    }

    const [vacante] = await db
      .insert(vacantes)
      .values({
        titulo: "Backend",
        descripcion: "API",
        rangoSalarial: "No especificado",
        empresaId: empresa.id,
        recruiterUsuarioId,
        estado: recruiterUsuarioId ? "Publicada" : null,
      })
      .returning();

    if (!vacante) {
      throw new Error("Failed to seed the vacancy");
    }

    const [rama] = await db
      .insert(applications)
      .values({
        usuarioId: postulanteId,
        recruiterUsuarioId,
        vacanteId: vacante.id,
        cvVersionId,
        status: "Rechazado",
        appliedDate: "2024-05-01",
        lastUpdated: "2024-05-05",
        techStack: ["Node.js"],
        archived,
      })
      .returning();

    if (!rama) {
      throw new Error("Failed to seed the branch");
    }

    const [hito] = await db.insert(hitos).values({ ramaId: rama.id, tipo: "Entrevista Técnica", date: "2024-05-03", status: "Entrevista Técnica" }).returning();

    if (!hito) {
      throw new Error("Failed to seed the hito");
    }

    await db.insert(feedback).values({
      hitoId: hito.id,
      fechaEntrevista: "2024-05-03",
      tipoEntrevista: "Entrevista Técnica",
      scoreTecnico: 3,
      scoreCultura: 3,
      // Analytics reads only the missing skills; the texts are the branch repository's to encrypt.
      fortalezas: "cifrado",
      debilidades: "cifrado",
      veredicto: "cifrado",
      habilidadesFaltantes: [falta],
    });

    return rama.id;
  }

  /** A corrected evaluation of a branch and its one result. */
  async function seedEvaluacion(ramaId: string, { aprobada, fechaVeredicto }: { aprobada: boolean; fechaVeredicto: Date }) {
    const id = randomUUID();
    const [plantilla] = await db
      .insert(plantillasTest)
      .values({ titulo: "Backend", tecnologias: ["Node.js"], duracionMinutos: 45, puntajeAprobacion: 60, version: "1.0", familiaId: id })
      .returning();

    if (!plantilla) {
      throw new Error("Failed to seed the template");
    }

    const [evaluacion] = await db
      .insert(evaluacionesTecnicas)
      .values({
        ramaId,
        plantillaId: plantilla.id,
        recruiterUsuarioId: recruiterId,
        fechaAsignacion: fechaVeredicto,
        fechaLimite: fechaVeredicto,
        fechaVeredicto,
        estado: "Corregida",
        puntajeObtenido: aprobada ? 100 : 0,
        puntajeMaximo: 100,
        aprobada,
      })
      .returning();

    if (!evaluacion) {
      throw new Error("Failed to seed the evaluation");
    }

    await db.insert(resultadosTecnologia).values({ evaluacionId: evaluacion.id, tecnologia: "Node.js", puntajeObtenido: aprobada ? 100 : 0, puntajeMaximo: 100, aprobada });
  }

  it("gives a Recruiter the branches assigned to them, archived ones included, and none of a colleague's", async () => {
    const rows = await repo.findApplicationsByUser(recruiterId);

    expect(rows.map(({ id }) => id)).toEqual([propia]);
    expect(rows[0]).toMatchObject({
      cvVersionId,
      cvVersion: "v1",
      postulanteId,
      postulante: "Ana Postulante",
      status: "Rechazado",
      techStack: ["Node.js"],
      hitoStatuses: ["Entrevista Técnica"],
      habilidadesFaltantes: ["Kubernetes"],
      entrevistaObtenida: true,
      resultados: [],
    });
  });

  it("reads what the corrected evaluations of the reader's branches measured, dated by their verdict", async () => {
    const fechaVeredicto = new Date("2026-12-10T12:00:00Z");
    await seedEvaluacion(propia, { aprobada: true, fechaVeredicto });
    await seedEvaluacion(delColega, { aprobada: false, fechaVeredicto });

    const rows = await repo.findApplicationsByUser(recruiterId);

    expect(rows.map(({ resultados }) => resultados)).toEqual([[{ tecnologia: "Node.js", aprobada: true, fecha: fechaVeredicto }]]);
  });

  it("gives a Postulante all their branches, and no missing skill that a Recruiter wrote", async () => {
    const rows = await repo.findApplicationsByUser(postulanteId);

    expect(Object.fromEntries(rows.map(({ id, habilidadesFaltantes }) => [id, habilidadesFaltantes]))).toEqual({ [propia]: [], [delColega]: [], [externa]: ["AWS"] });
  });
});
