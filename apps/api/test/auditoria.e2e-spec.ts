import type { INestApplication } from "@nestjs/common";
import type { Application, AuthResponse, BranchAuditRecord, BranchAuditReport, ChatAuditRecord, SessionAuditReport, Vacante } from "@repo/models";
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

  it("keeps the whole state of the branch before and after every change", async () => {
    const otro = await registrar(http, { role: "recruiter", nombreCompleto: "Bruno Sosa" });
    await post(admin, `/admin/branches/${rama.id}/reassign`, { recruiterId: otro.user.id }).expect(201);

    const [reasignacion, alta] = await auditoria(admin);

    expect(alta).toMatchObject({
      beforeSnapshot: null,
      afterSnapshot: { usuarioId: postulante.user.id, recruiterUsuarioId: recruiter.user.id, status: "Enviado", archived: false },
    });
    expect(reasignacion?.beforeSnapshot).toEqual(alta?.afterSnapshot);
    expect(reasignacion?.afterSnapshot).toEqual({ ...alta?.afterSnapshot, recruiterUsuarioId: otro.user.id, lastUpdated: expect.any(String) });
  });

  describe("reports", () => {
    const reporteDeRamas = async (query = "") => (await get(admin, `/admin/audit/branches${query}`).expect(200)).body as BranchAuditReport;
    const reporteDeAccesos = async (query = "") => (await get(admin, `/admin/audit/sessions${query}`).expect(200)).body as SessionAuditReport;

    it("names who changed which branch, and the people behind the change", async () => {
      const otro = await registrar(http, { role: "recruiter", nombreCompleto: "Bruno Sosa" });
      await post(admin, `/admin/branches/${rama.id}/reassign`, { recruiterId: otro.user.id }).expect(201);

      const { items, total } = await reporteDeRamas();

      expect(total).toBe(2);
      expect(items[0]).toMatchObject({
        action: "BRANCH_REASSIGNED",
        actor: { email: "admin@example.com" },
        branch: { id: rama.id, company: "Acme", role: "Backend Engineer", postulante: postulante.user.nombreCompleto },
        hito: "Asignación de responsable",
        before: { recruiterUsuarioId: "Ana Ruiz", vacanteId: "Backend Engineer", cvVersionId: "v1" },
        after: { recruiterUsuarioId: "Bruno Sosa" },
      });
    });

    it("filters the branches by action, person and day, and pages them", async () => {
      await post(recruiter.token, `/branches/${rama.id}/hitos`, { tipo: "RRHH", date: rama.appliedDate }).expect(201);

      expect((await reporteDeRamas("?accion=HITO_ADDED")).items.map(({ action }) => action)).toEqual(["HITO_ADDED"]);
      expect((await reporteDeRamas("?usuario=ana%20RUIZ")).items.map(({ action }) => action)).toEqual(["HITO_ADDED"]);
      expect((await reporteDeRamas("?usuario=%25")).total).toBe(0);
      expect((await reporteDeRamas(`?desde=${rama.appliedDate}&hasta=${rama.appliedDate}`)).total).toBe(2);
      expect((await reporteDeRamas("?hasta=2020-01-01")).total).toBe(0);
      expect(await reporteDeRamas("?limite=1&pagina=2")).toMatchObject({ total: 2, items: [{ action: "BRANCH_APPLIED" }] });
      await get(admin, "/admin/audit/branches?desde=ayer").expect(400);
    });

    it("records each login, logout and failed attempt, and never a password", async () => {
      const token = await login(http, postulante.user.email, DEFAULT_PASSWORD);
      await post(token, "/auth/logout").expect(204);
      await post(token, "/auth/logout").expect(401);
      await request(http).post("/auth/login").send({ email: postulante.user.email, password: "clave-equivocada" }).expect(401);
      await request(http).post("/auth/login").send({ email: "nadie@example.com", password: "clave-equivocada" }).expect(401);

      const { items } = await reporteDeAccesos();

      expect(items.slice(0, 4).map(({ action, email, usuario }) => [action, email, usuario?.usuarioId ?? null])).toEqual([
        ["LOGIN_FAILED", "nadie@example.com", null],
        ["LOGIN_FAILED", postulante.user.email, postulante.user.id],
        ["LOGOUT", postulante.user.email, postulante.user.id],
        ["LOGIN", postulante.user.email, postulante.user.id],
      ]);
      expect(JSON.stringify(items)).not.toContain("clave-equivocada");
      expect((await reporteDeAccesos("?accion=LOGOUT")).total).toBe(1);
      expect((await reporteDeAccesos("?usuario=nadie")).total).toBe(1);
    });

    it("opens to the Administrador only", async () => {
      for (const ruta of ["/admin/audit/branches", "/admin/audit/sessions"]) {
        await get(postulante.token, ruta).expect(403);
        await get(recruiter.token, ruta).expect(403);
        await request(http).get(ruta).expect(401);
      }
    });
  });
});
