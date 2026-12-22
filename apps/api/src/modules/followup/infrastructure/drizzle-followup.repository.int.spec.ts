import { randomUUID } from "node:crypto";
import type { ApplicationStatus, CreateRecordatorioInput } from "@repo/models";
import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { makeTestDb, truncateAll } from "../../../../test/setup/db";
import { applications, cvVersions, empresas, evaluacionesTecnicas, plantillasTest, recordatorios, usuarios, vacantes } from "../../../database/schema/index";
import { DrizzleFollowupRepository } from "./drizzle-followup.repository";

describe("DrizzleFollowupRepository", () => {
  const { pool, db } = makeTestDb();
  const repo = new DrizzleFollowupRepository(db);
  let postulanteId: string;
  let recruiterId: string;
  let publicadaId: string;
  let externaId: string;

  afterAll(async () => {
    await pool.end();
  });

  beforeEach(async () => {
    await truncateAll(db);

    postulanteId = await seedUsuario("ada@jobbranch.dev", "Ada Lovelace");
    recruiterId = await seedUsuario("grace@jobbranch.dev", "Grace Hopper");
    publicadaId = await seedRama({ recruiterUsuarioId: recruiterId });
    externaId = await seedRama({ recruiterName: "Laura García", recruiterEmail: "l.garcia@meli.com", recruiterLinkedin: "linkedin.com/in/lauragarcia" });
  });

  async function seedUsuario(email: string, nombreCompleto: string) {
    const [usuario] = await db.insert(usuarios).values({ email, nombreCompleto }).returning();

    if (!usuario) {
      throw new Error(`Failed to seed user ${email}`);
    }

    return usuario.id;
  }

  /** A branch of the Postulante on a vacancy of its own: published when it has a responsible Recruiter. */
  async function seedRama(valores: Partial<typeof applications.$inferInsert> = {}) {
    const [empresa] = await db.insert(empresas).values({ nombre: "Acme", industria: "Software" }).returning();
    const [cv] = await db.insert(cvVersions).values({ usuarioId: postulanteId, name: "v1", focus: "General", estado: "disponible" }).returning();

    if (!empresa || !cv) {
      throw new Error("Failed to seed the empresa and the CvVersion");
    }

    const [vacante] = await db
      .insert(vacantes)
      .values({ titulo: "Backend Engineer", descripcion: "API en Node.js", tecnologiasRequeridas: ["Node.js"], rangoSalarial: "No especificado", empresaId: empresa.id })
      .returning();

    if (!vacante) {
      throw new Error("Failed to seed the vacante");
    }

    const [rama] = await db
      .insert(applications)
      .values({
        usuarioId: postulanteId,
        vacanteId: vacante.id,
        cvVersionId: cv.id,
        status: "Enviado",
        appliedDate: "2024-01-01",
        lastUpdated: "2024-01-01",
        ...valores,
      })
      .returning();

    if (!rama) {
      throw new Error("Failed to seed the branch");
    }

    return rama.id;
  }

  const ids = (ramas: { ramaId: string }[]) => ramas.map(({ ramaId }) => ramaId).sort();

  it("scopes each role to the branches it works on", async () => {
    await expect(repo.findActiveBranches(recruiterId).then(ids)).resolves.toEqual([publicadaId]);
    await expect(repo.findActiveBranches(postulanteId).then(ids)).resolves.toEqual([externaId]);
    await expect(repo.findAllActiveBranches().then(ids)).resolves.toEqual([publicadaId, externaId].sort());
  });

  it.each<[string, Partial<typeof applications.$inferInsert>]>([
    ["an archived branch", { archived: true }],
    ["an offer", { status: "Oferta" satisfies ApplicationStatus }],
    ["a rejection", { status: "Rechazado" satisfies ApplicationStatus }],
  ])("leaves out %s of both kinds", async (_caso, valores) => {
    await db.update(applications).set(valores);

    await expect(repo.findActiveBranches(recruiterId)).resolves.toEqual([]);
    await expect(repo.findActiveBranches(postulanteId)).resolves.toEqual([]);
    await expect(repo.findAllActiveBranches()).resolves.toEqual([]);
  });

  it("names the Postulante as the contact of a published branch and the typed one of an external branch", async () => {
    // A name copied onto a published branch is not its contact.
    await db.update(applications).set({ recruiterName: "Grace Hopper" }).where(eq(applications.id, publicadaId));

    await expect(repo.findBranchById(publicadaId)).resolves.toMatchObject({ contacto: { rol: "postulante", nombre: "Ada Lovelace", email: "ada@jobbranch.dev" } });
    await expect(repo.findBranchById(externaId)).resolves.toMatchObject({
      contacto: { rol: "recruiter", nombre: "Laura García", email: "l.garcia@meli.com", linkedin: "linkedin.com/in/lauragarcia" },
    });
  });

  it("has no contact for an external branch without a typed one", async () => {
    const sinContacto = await seedRama();

    await expect(repo.findBranchById(sinContacto)).resolves.toMatchObject({ contacto: null });
  });

  const pendiente = (ramaId: string): CreateRecordatorioInput => ({ ramaId, fechaVencimiento: "2024-01-08", diasInactividad: 7, estado: "pendiente" });

  it("reads the latest reminder of each branch in one go", async () => {
    await db.insert(recordatorios).values([
      { ...pendiente(externaId), fechaVencimiento: "2024-02-01", estado: "resuelto" },
      { ...pendiente(externaId), fechaVencimiento: "2024-01-08" },
    ]);

    const porRama = await repo.findRecordatorios([externaId, publicadaId]);

    expect(porRama.size).toBe(1);
    expect(porRama.get(externaId)).toMatchObject({ fechaVencimiento: "2024-02-01", estado: "resuelto" });
    await expect(repo.findRecordatorios([])).resolves.toEqual(new Map());
  });

  it("writes over the branch's reminder instead of adding another", async () => {
    const creado = await repo.upsertRecordatorio(pendiente(externaId));

    await expect(repo.upsertRecordatorio({ ...pendiente(externaId), estado: "resuelto" })).resolves.toMatchObject({ id: creado.id, estado: "resuelto" });
  });

  it("leaves one row when two writes arrive at once", async () => {
    await Promise.all([repo.upsertRecordatorio(pendiente(externaId)), repo.upsertRecordatorio({ ...pendiente(externaId), estado: "resuelto" })]);

    await expect(db.select().from(recordatorios).where(eq(recordatorios.ramaId, externaId))).resolves.toHaveLength(1);
  });

  /** The reminder of the deadline of a test assigned to the published branch. */
  async function seedRecordatorioDeEvaluacion() {
    const [plantilla] = await db
      .insert(plantillasTest)
      .values({ titulo: "Backend", tecnologias: ["Node.js"], duracionMinutos: 45, puntajeAprobacion: 60, version: "1.0", familiaId: randomUUID() })
      .returning();

    if (!plantilla) {
      throw new Error("Failed to seed the plantilla");
    }

    const [evaluacion] = await db
      .insert(evaluacionesTecnicas)
      .values({
        ramaId: publicadaId,
        plantillaId: plantilla.id,
        recruiterUsuarioId: recruiterId,
        fechaAsignacion: new Date("2024-01-01T12:00:00Z"),
        fechaLimite: new Date("2024-03-01T12:00:00Z"),
        estado: "Asignada",
        puntajeMaximo: 100,
      })
      .returning();

    if (!evaluacion) {
      throw new Error("Failed to seed the evaluacion");
    }

    const [recordatorio] = await db
      .insert(recordatorios)
      .values({ ...pendiente(publicadaId), fechaVencimiento: "2024-03-01", diasInactividad: 0, evaluacionId: evaluacion.id })
      .returning();

    if (!recordatorio) {
      throw new Error("Failed to seed the recordatorio");
    }

    return recordatorio;
  }

  it("never reads nor writes over the reminder of a test's deadline", async () => {
    const delTest = await seedRecordatorioDeEvaluacion();

    await expect(repo.findRecordatorios([publicadaId])).resolves.toEqual(new Map());

    const hecho = await repo.upsertRecordatorio({ ...pendiente(publicadaId), estado: "resuelto" });

    expect(hecho.id).not.toBe(delTest.id);
    await expect(db.select().from(recordatorios).where(eq(recordatorios.id, delTest.id))).resolves.toEqual([delTest]);
    await expect(repo.findRecordatorios([publicadaId])).resolves.toEqual(new Map([[publicadaId, hecho]]));
  });
});
