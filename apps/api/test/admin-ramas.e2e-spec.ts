import type { INestApplication } from "@nestjs/common";
import type { Application, AuthResponse, BranchSummaries, Notificacion, Vacante } from "@repo/models";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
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

const ADMIN_EMAIL = "admin@example.com";

describe("Administración de ramas (e2e)", () => {
  const { pool, db } = makeTestDb();
  let app: INestApplication;
  let http: Awaited<ReturnType<typeof createTestApp>>["http"];
  let ana: AuthResponse;
  let bruno: AuthResponse;
  let postulante: AuthResponse;
  let admin: string;
  let cvVersionId: string;

  beforeAll(async () => {
    ({ app, http } = await createTestApp());
  });

  afterAll(async () => {
    await truncateAll(db);
    await app.close();
    await pool.end();
  });

  beforeEach(async () => {
    await truncateAll(db);
    ana = await registrar(http, { role: "recruiter", nombreCompleto: "Ana Ruiz" });
    bruno = await registrar(http, { role: "recruiter", nombreCompleto: "Bruno Sosa" });
    postulante = await registrar(http);
    await crearAdministrador(app, ADMIN_EMAIL, DEFAULT_PASSWORD);
    admin = await login(http, ADMIN_EMAIL, DEFAULT_PASSWORD);
    const [cv] = await db.insert(cvVersions).values({ usuarioId: postulante.user.id, name: "v1", focus: "General", estado: "disponible" }).returning();
    cvVersionId = cv?.id ?? "";
  });

  const post = (token: string, ruta: string, body: object = {}) => request(http).post(ruta).set("Authorization", `Bearer ${token}`).send(body);
  const get = (token: string, ruta: string) => request(http).get(ruta).set("Authorization", `Bearer ${token}`);
  const publicar = async (): Promise<Vacante> => (await post(ana.token, "/vacantes", VACANTE).expect(201)).body;
  const postularse = async (vacanteId: string): Promise<Application> => (await post(postulante.token, `/vacantes/${vacanteId}/postulaciones`, { cvVersionId }).expect(201)).body;
  const reasignar = (ramaId: string, recruiterId: string) => post(admin, `/admin/branches/${ramaId}/reassign`, { recruiterId });
  const reactivar = (ramaId: string) => post(admin, `/admin/branches/${ramaId}/reactivate`);
  const archivar = (quien: AuthResponse, ramaId: string) => post(quien.token, `/branches/${ramaId}/archive`, { motivo: "Búsqueda pausada" }).expect(201);

  it("lists every branch without its private data", async () => {
    const rama = await postularse((await publicar()).id);

    const { items } = (await get(admin, "/admin/branches").expect(200)).body as BranchSummaries;

    expect(items).toMatchObject([{ id: rama.id, company: "Acme", postulante: { usuarioId: postulante.user.id }, responsable: { nombre: "Ana Ruiz" }, archived: false }]);
    expect(Object.keys(items[0] ?? {})).not.toContain("timeline");
    expect(Object.keys(items[0] ?? {})).not.toContain("notes");
  });

  it("moves a published branch to another Recruiter, who works on it at once while the previous one loses it", async () => {
    const vacante = await publicar();
    const rama = await postularse(vacante.id);

    expect((await reasignar(rama.id, bruno.user.id).expect(201)).body).toMatchObject({ id: rama.id, responsable: { usuarioId: bruno.user.id, nombre: "Bruno Sosa" } });

    await get(ana.token, `/branches/${rama.id}`).expect(404);
    const delNuevo = (await get(bruno.token, `/branches/${rama.id}`).expect(200)).body as Application;
    expect(delNuevo).toMatchObject({ puedeGestionar: true });
    expect(delNuevo.timeline.at(-1)).toMatchObject({
      tipo: "Asignación de responsable",
      emisor: { nombre: "Administrador de Prueba" },
      observaciones: "De Ana Ruiz a Bruno Sosa",
    });
    // The Vacante keeps who published it.
    expect((await get(ana.token, "/vacantes/mias").expect(200)).body.items).toMatchObject([{ id: vacante.id }]);

    await vi.waitFor(
      async () => {
        const items: Notificacion[] = (await get(postulante.token, "/notificaciones").expect(200)).body.items;
        expect(items.map(({ titulo }) => titulo)).toContain("Cambió tu reclutador: Backend Engineer");
      },
      { timeout: 5000 },
    );
  });

  it("refuses a reassignment to the same person or to someone who is no Recruiter", async () => {
    const rama = await postularse((await publicar()).id);

    expect((await reasignar(rama.id, ana.user.id).expect(409)).body.codigo).toBe("RECRUITER_SIN_CAMBIOS");
    expect((await reasignar(rama.id, postulante.user.id).expect(400)).body.codigo).toBe("RECRUITER_INVALIDO");
  });

  it("refuses to reassign an external branch, and reactivates it", async () => {
    const externa = (
      await post(postulante.token, "/branches", { company: "Globant", role: "SRE", status: "Enviado", cvVersionId, appliedDate: "2026-12-21", techStack: [] }).expect(201)
    ).body as Application;

    expect((await reasignar(externa.id, bruno.user.id).expect(409)).body.codigo).toBe("POSTULACION_EXTERNA");
    expect((await reactivar(externa.id).expect(409)).body.codigo).toBe("POSTULACION_ACTIVA");
    await archivar(postulante, externa.id);
    expect((await reactivar(externa.id).expect(201)).body).toMatchObject({ archived: false, responsable: null });
  });

  it("brings an archived branch back with its history, recording the Administrador", async () => {
    const rama = await postularse((await publicar()).id);
    await archivar(ana, rama.id);

    expect((await reactivar(rama.id).expect(201)).body).toMatchObject({ id: rama.id, archived: false, status: "Enviado" });

    const vista = (await get(postulante.token, `/branches/${rama.id}`).expect(200)).body as Application;
    expect(vista.timeline.map(({ tipo }) => tipo)).toEqual(["Postulación", "Asignación de responsable", "Archivo", "Reactivación"]);
    expect(vista.timeline.at(-1)).toMatchObject({ emisor: { nombre: "Administrador de Prueba" } });
  });

  it("refuses to reactivate beside another active branch on the same published vacancy", async () => {
    const vacante = await publicar();
    const vieja = await postularse(vacante.id);
    await archivar(ana, vieja.id);
    const nueva = await postularse(vacante.id);

    expect((await reactivar(vieja.id).expect(409)).body).toMatchObject({ codigo: "YA_POSTULADO", ramaId: nueva.id });
  });

  it("shows the Postulante the LinkedIn the responsible Recruiter filled in", async () => {
    const rama = await postularse((await publicar()).id);
    const editar = (linkedin: string) => request(http).patch("/personas/me").set("Authorization", `Bearer ${ana.token}`).send({ linkedin });

    await editar("http://linkedin.com/in/ana").expect(400);
    await editar("https://www.linkedin.com/in/ana").expect(200);

    const vista = (await get(postulante.token, `/branches/${rama.id}`).expect(200)).body as Application;
    expect(vista.responsable).toMatchObject({ linkedin: "https://www.linkedin.com/in/ana" });
  });

  it("serves neither route to the other roles", async () => {
    const rama = await postularse((await publicar()).id);

    for (const token of [ana.token, postulante.token]) {
      await get(token, "/admin/branches").expect(403);
      await post(token, `/admin/branches/${rama.id}/reassign`, { recruiterId: bruno.user.id }).expect(403);
      await post(token, `/admin/branches/${rama.id}/reactivate`).expect(403);
    }
  });
});
