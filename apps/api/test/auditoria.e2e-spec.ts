import type { INestApplication } from "@nestjs/common";
import type { Application, AuthResponse, BranchAuditRecord, ChatAuditRecord, Vacante } from "@repo/models";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { cvVersions } from "../src/database/schema/index";
import { createTestApp } from "./setup/app";
import { crearAdministrador, DEFAULT_PASSWORD, login, registrar } from "./setup/auth";
import { makeTestDb, truncateAll } from "./setup/db";

const VACANTE = {
  publicar: true,
  titulo: "Backend Engineer",
  empresa: "Acme",
  descripcion: "API en Node.js",
  tecnologias: ["Node.js"],
  modalidad: "Remoto",
  seniority: "Senior",
  fechaVencimiento: "2099-01-01",
};

describe("Auditoría de ramas y chat (e2e)", () => {
  const { pool, db } = makeTestDb();
  let app: INestApplication;
  let http: Awaited<ReturnType<typeof createTestApp>>["http"];
  let recruiter: AuthResponse;
  let postulante: AuthResponse;
  let admin: string;
  let rama: Application;

  beforeAll(async () => {
    ({ app, http } = await createTestApp());
  });

  afterAll(async () => {
    await truncateAll(db);
    await app.close();
    await pool.end();
  });

  const post = (token: string, ruta: string, body: object = {}) => request(http).post(ruta).set("Authorization", `Bearer ${token}`).send(body);
  const get = (token: string, ruta: string) => request(http).get(ruta).set("Authorization", `Bearer ${token}`);
  const auditoria = async (token: string) => (await get(token, `/branches/${rama.id}/audit`).expect(200)).body as BranchAuditRecord[];
  const auditoriaDelChat = async (token: string) => (await get(token, `/branches/${rama.id}/chat-audit`).expect(200)).body as ChatAuditRecord[];

  beforeEach(async () => {
    await truncateAll(db);
    recruiter = await registrar(http, { role: "recruiter", nombreCompleto: "Ana Ruiz" });
    postulante = await registrar(http);
    await crearAdministrador(app, "admin@example.com", DEFAULT_PASSWORD);
    admin = await login(http, "admin@example.com", DEFAULT_PASSWORD);
    const [cv] = await db.insert(cvVersions).values({ usuarioId: postulante.user.id, name: "v1", focus: "General", estado: "disponible" }).returning();
    const vacante = (await post(recruiter.token, "/vacantes", VACANTE).expect(201)).body as Vacante;
    rama = (await post(postulante.token, `/vacantes/${vacante.id}/postulaciones`, { cvVersionId: cv?.id }).expect(201)).body;
  });

  it("records who changed a branch, with what it was before and after, and no private text", async () => {
    await post(recruiter.token, `/branches/${rama.id}/hitos`, { tipo: "RRHH", date: rama.appliedDate, observaciones: "Pide mucho" }).expect(201);
    await post(recruiter.token, `/branches/${rama.id}/archive`, { motivo: "Búsqueda pausada" }).expect(201);
    await post(admin, `/admin/branches/${rama.id}/reactivate`).expect(201);

    const registros = await auditoria(admin);

    expect(registros.map(({ action, actorUserId }) => [action, actorUserId]).slice(1)).toEqual([
      ["BRANCH_ARCHIVED", recruiter.user.id],
      ["HITO_ADDED", recruiter.user.id],
      ["BRANCH_APPLIED", postulante.user.id],
    ]);
    expect(registros[0]).toMatchObject({ action: "BRANCH_REACTIVATED", beforeSnapshot: { archived: true }, afterSnapshot: { archived: false } });
    expect(registros[2]).toMatchObject({ beforeSnapshot: { status: "Enviado" }, afterSnapshot: { status: "RRHH" } });
    expect(JSON.stringify(registros)).not.toMatch(/Pide mucho|Búsqueda pausada/);
  });

  it("hides from the Postulante that the Recruiter wrote a Feedback", async () => {
    const { timeline } = (await post(recruiter.token, `/branches/${rama.id}/hitos`, { tipo: "RRHH", date: rama.appliedDate }).expect(201)).body as Application;
    const feedback = { scoreTecnico: 3, scoreCultura: 4, fortalezas: "Clara", debilidades: "Poca práctica", veredicto: "Sigue", habilidadesFaltantes: [] };
    await post(recruiter.token, `/branches/${rama.id}/hitos/${timeline.at(-1)?.id}/feedback`, feedback).expect(201);

    for (const token of [recruiter.token, admin]) {
      expect((await auditoria(token)).map(({ action }) => action)).toEqual(["FEEDBACK_ADDED", "HITO_ADDED", "BRANCH_APPLIED"]);
    }
    expect((await auditoria(postulante.token)).map(({ action }) => action)).toEqual(["HITO_ADDED", "BRANCH_APPLIED"]);
  });

  it("writes nothing for a change that was refused", async () => {
    await post(postulante.token, `/branches/${rama.id}/archive`, { motivo: "No me toca" }).expect(404);

    expect((await auditoria(postulante.token)).map(({ action }) => action)).toEqual(["BRANCH_APPLIED"]);
  });

  it("records a message sent and read, never its text", async () => {
    await post(postulante.token, `/chat/${rama.id}/messages`, { contenido: "Hola Ana" }).expect(201);
    await get(recruiter.token, `/chat/${rama.id}/messages`).expect(200);
    await get(recruiter.token, `/chat/${rama.id}/messages`).expect(200);

    const registros = await auditoriaDelChat(admin);

    expect(registros).toMatchObject([
      { action: "MESSAGES_MARKED_READ", actorUserId: recruiter.user.id, messageCount: 1 },
      { action: "MESSAGE_SENT", actorUserId: postulante.user.id, recipientUserId: recruiter.user.id },
    ]);
    expect(JSON.stringify(registros)).not.toContain("Hola Ana");
  });

  it("opens both trails to the two parties and the Administrador, and to nobody else", async () => {
    const ajeno = await registrar(http, { role: "recruiter" });

    for (const ruta of [`/branches/${rama.id}/audit`, `/branches/${rama.id}/chat-audit`]) {
      for (const token of [postulante.token, recruiter.token, admin]) {
        await get(token, ruta).expect(200);
      }

      await get(ajeno.token, ruta).expect(404);
      await request(http).get(ruta).expect(401);
    }
  });
});
