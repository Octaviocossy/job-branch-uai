import { randomBytes, randomUUID } from "node:crypto";
import { NotFoundException } from "@nestjs/common";
import type { EvaluacionEstado } from "@repo/models";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { makeTestDb, truncateAll } from "../../../../test/setup/db";
import { applications, cvVersions, empresas, evaluacionesTecnicas, hitos, plantillasTest, usuarios, vacantes } from "../../../database/schema/index";
import { Cipher } from "../../../shared/crypto/cipher";
import { DrizzleAnalyticsReadRepository } from "../../analytics/infrastructure/drizzle-analytics-read.repository";
import { DrizzleCvVersionRepository } from "./drizzle-cv-version.repository";

describe("DrizzleCvVersionRepository", () => {
  const { pool, db } = makeTestDb();
  const repo = new DrizzleCvVersionRepository(db, Cipher.fromBase64(randomBytes(32).toString("base64")));
  let userId: string;
  let cvVersionId: string;
  let vacanteId: string;

  beforeAll(async () => {
    await truncateAll(db);
  });

  afterAll(async () => {
    await pool.end();
  });

  beforeEach(async () => {
    await truncateAll(db);

    const [user] = await db.insert(usuarios).values({ email: "demo@jobbranch.dev", nombreCompleto: "Demo" }).returning();

    if (!user) {
      throw new Error("Failed to seed the demo user");
    }

    userId = user.id;

    const [cvVersion] = await db.insert(cvVersions).values({ usuarioId: userId, name: "v1", focus: "General", estado: "disponible" }).returning();

    if (!cvVersion) {
      throw new Error("Failed to seed the cv version");
    }

    cvVersionId = cvVersion.id;

    const [empresa] = await db.insert(empresas).values({ nombre: "Acme", industria: "Tech" }).returning();

    if (!empresa) {
      throw new Error("Failed to seed the empresa");
    }

    const [vacante] = await db.insert(vacantes).values({ titulo: "Backend Engineer", descripcion: "...", rangoSalarial: "USD 60-80k", empresaId: empresa.id }).returning();

    if (!vacante) {
      throw new Error("Failed to seed the vacante");
    }

    vacanteId = vacante.id;
  });

  it("dates a version by the day it was in Argentina, not in UTC", async () => {
    await db.update(cvVersions).set({ createdAt: new Date("2026-12-23T01:00:00Z") }).where(eq(cvVersions.id, cvVersionId));

    expect(await repo.findAllByUser(userId)).toMatchObject([{ createdAt: "2026-12-22" }]);
  });

  const CARTA = "Estimados: me interesa la posición.";
  const CONTENIDO = Buffer.from("%PDF-1.4 datos personales de Demo");
  const archivo = { buffer: CONTENIDO, sizeBytes: CONTENIDO.length, nombre: "Currículum.pdf", tipo: "application/pdf", estado: "disponible" as const };

  async function fila(id: string) {
    const [row] = await db.select().from(cvVersions).where(eq(cvVersions.id, id));

    if (!row) {
      throw new Error("Missing the cv version row");
    }

    return row;
  }

  async function otroUsuario() {
    const [otherUser] = await db.insert(usuarios).values({ email: "other@jobbranch.dev", nombreCompleto: "Other" }).returning();

    if (!otherUser) {
      throw new Error("Failed to seed the other user");
    }

    return otherUser.id;
  }

  it("stores the file encrypted and gives its owner the original back", async () => {
    const updated = await repo.updateFile(cvVersionId, userId, archivo);

    expect(updated).toMatchObject({ archivoNombre: "Currículum.pdf", tamanioBytes: CONTENIDO.length });
    expect((await fila(cvVersionId)).archivoCv?.includes(CONTENIDO)).toBe(false);
    await expect(repo.findFile(cvVersionId, userId)).resolves.toEqual({ nombre: "Currículum.pdf", tipo: "application/pdf", contenido: CONTENIDO });
  });

  it("gives the file to nobody else, and has none before an upload", async () => {
    await expect(repo.findFile(cvVersionId, userId)).resolves.toBeNull();

    await repo.updateFile(cvVersionId, userId, archivo);

    await expect(repo.findFile(cvVersionId, await otroUsuario())).resolves.toBeNull();
  });

  it("stores the cover letter encrypted and returns it in clear", async () => {
    const creada = await repo.create({ usuarioId: userId, name: "v2", focus: "General", tags: [], cartaPresentacion: CARTA });

    expect(creada.cartaPresentacion).toBe(CARTA);
    expect((await fila(creada.id)).cartaPresentacion).not.toContain("Estimados");
    await expect(repo.findById(creada.id, userId)).resolves.toMatchObject({ cartaPresentacion: CARTA });
  });

  it("update changes what it is given, keeps what it is not and removes the letter on null", async () => {
    await repo.update(cvVersionId, userId, { cartaPresentacion: CARTA });
    expect((await fila(cvVersionId)).cartaPresentacion).not.toContain("Estimados");

    await expect(repo.update(cvVersionId, userId, { focus: "Backend", tags: ["node"] })).resolves.toMatchObject({
      name: "v1",
      focus: "Backend",
      tags: ["node"],
      cartaPresentacion: CARTA,
    });
    await expect(repo.update(cvVersionId, userId, { cartaPresentacion: null })).resolves.toMatchObject({ cartaPresentacion: null });
  });

  const rama = () => ({ usuarioId: userId, cvVersionId, vacanteId, status: "Enviado", appliedDate: "2026-12-01", lastUpdated: "2026-12-01" });

  it("writes neither the name nor the file once an Application uses the version, and still writes the focus", async () => {
    await db.insert(applications).values(rama());

    await expect(repo.update(cvVersionId, userId, { name: "v2" })).resolves.toBeNull();
    await expect(repo.updateFile(cvVersionId, userId, archivo)).resolves.toBeNull();
    await expect(repo.update(cvVersionId, userId, { focus: "Backend" })).resolves.toMatchObject({ name: "v1", focus: "Backend" });
  });

  it("waits for an Application being opened at the same time, and then writes nothing", async () => {
    let confirmar = () => {};
    let insertada = () => {};
    const yaInsertada = new Promise<void>((resolve) => {
      insertada = resolve;
    });
    const apertura = db.transaction(async (tx) => {
      await tx.insert(applications).values(rama());
      insertada();
      await new Promise<void>((resolve) => {
        confirmar = resolve;
      });
    });
    await yaInsertada;

    const cambio = repo.update(cvVersionId, userId, { name: "v2" });
    // The Application commits only once the write is waiting on a lock, so the test cannot pass without that lock.
    try {
      await vi.waitFor(async () => {
        const { rows } = await pool.query("select 1 from pg_stat_activity where wait_event_type = 'Lock' and datname = current_database()");
        expect(rows).not.toHaveLength(0);
      });
    } finally {
      // Also when it fails: an open transaction would block the next tests.
      confirmar();
    }

    await expect(cambio).resolves.toBeNull();
    await apertura;
    expect((await fila(cvVersionId)).name).toBe("v1");
  });

  it("unarchive brings a version back to disponible, never as the Output Profile", async () => {
    await repo.setOutputProfile(cvVersionId, userId);
    await repo.archive(cvVersionId, userId);

    await expect(repo.unarchive(cvVersionId, userId)).resolves.toMatchObject({ estado: "disponible", esPerfilSalida: false });
  });

  it("setSnapshotVacante persists snapshot_vacante_id and round-trips through findById", async () => {
    const updated = await repo.setSnapshotVacante(cvVersionId, userId, vacanteId);

    expect(updated.snapshotVacanteId).toBe(vacanteId);

    const found = await repo.findById(cvVersionId, userId);

    expect(found?.snapshotVacanteId).toBe(vacanteId);
  });

  it("setSnapshotVacante round-trips through findAllByUser", async () => {
    await repo.setSnapshotVacante(cvVersionId, userId, vacanteId);

    const all = await repo.findAllByUser(userId);

    expect(all.find((cv) => cv.id === cvVersionId)?.snapshotVacanteId).toBe(vacanteId);
  });

  it("throws NotFoundException when the cv version does not belong to the user", async () => {
    await expect(repo.setSnapshotVacante(cvVersionId, await otroUsuario(), vacanteId)).rejects.toBeInstanceOf(NotFoundException);
  });

  describe("computeRendimiento and the analytics", () => {
    const analitica = new DrizzleAnalyticsReadRepository(db);

    /** A branch applied with the version, with or without the Hito of an interview and with the given evaluations. */
    async function seedRama({ hito = false, evaluaciones = [] }: { hito?: boolean; evaluaciones?: Array<{ estado: EvaluacionEstado; aprobada: boolean | null }> } = {}) {
      const [rama] = await db
        .insert(applications)
        .values({ usuarioId: userId, vacanteId, cvVersionId, status: "Enviado", appliedDate: "2026-12-01", lastUpdated: "2026-12-01" })
        .returning();

      if (!rama) {
        throw new Error("Failed to seed the branch");
      }

      if (hito) {
        await db.insert(hitos).values({ ramaId: rama.id, tipo: "Entrevista Técnica", date: "2026-12-02", status: "Entrevista Técnica" });
      }

      for (const { estado, aprobada } of evaluaciones) {
        const [plantilla] = await db
          .insert(plantillasTest)
          .values({ titulo: "Backend", tecnologias: ["Node.js"], duracionMinutos: 45, puntajeAprobacion: 60, version: "1.0", familiaId: randomUUID() })
          .returning();

        if (!plantilla) {
          throw new Error("Failed to seed the template");
        }

        await db.insert(evaluacionesTecnicas).values({
          ramaId: rama.id,
          plantillaId: plantilla.id,
          recruiterUsuarioId: userId,
          fechaAsignacion: new Date(),
          fechaLimite: new Date(),
          fechaVeredicto: aprobada === null ? null : new Date(),
          estado,
          puntajeMaximo: 100,
          aprobada,
        });
      }

      return rama.id;
    }

    const aprobada = { estado: "Corregida" as const, aprobada: true };

    it("count the same interviews: with a Hito, an approved evaluation, both or neither, once per branch", async () => {
      const esperadas = [await seedRama({ hito: true }), await seedRama({ evaluaciones: [aprobada, aprobada] }), await seedRama({ hito: true, evaluaciones: [aprobada] })];
      await seedRama();
      await seedRama({ evaluaciones: [{ estado: "Corregida", aprobada: false }] });
      // Cancelled or expired without a verdict: neither changes anything (invariant 20).
      await seedRama({
        evaluaciones: [
          { estado: "Archivada", aprobada: null },
          { estado: "Vencida", aprobada: null },
        ],
      });

      const leidas = await analitica.findApplicationsByUser(userId);

      expect(await repo.computeRendimiento(cvVersionId)).toEqual({ applications: 6, interviews: 3 });
      expect(
        leidas
          .filter((fila) => fila.entrevistaObtenida)
          .map((fila) => fila.id)
          .sort(),
      ).toEqual(esperadas.sort());
    });

    it("keep the verdict of an evaluation archived after it", async () => {
      await seedRama({ evaluaciones: [{ estado: "Archivada", aprobada: true }] });

      expect(await repo.computeRendimiento(cvVersionId)).toEqual({ applications: 1, interviews: 1 });
    });
  });
});
