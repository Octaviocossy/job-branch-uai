import type { INestApplication } from "@nestjs/common";
import type { Application, AuthResponse, Vacante, VacantesPublicadas } from "@repo/models";
import { eq } from "drizzle-orm";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { cvVersions, vacantes } from "../src/database/schema/index";
import { createTestApp } from "./setup/app";
import { registrar } from "./setup/auth";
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

describe("Publicaciones y postulaciones (e2e)", () => {
  const { pool, db } = makeTestDb();
  let app: INestApplication;
  let http: Awaited<ReturnType<typeof createTestApp>>["http"];
  let recruiter: AuthResponse;
  let postulante: AuthResponse;
  let cvVersionId: string;

  beforeAll(async () => {
    ({ app, http } = await createTestApp());
  });

  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  beforeEach(async () => {
    await truncateAll(db);
    recruiter = await registrar(http, { role: "recruiter", nombreCompleto: "Rita Recruiter" });
    postulante = await registrar(http);
    const [cv] = await db.insert(cvVersions).values({ usuarioId: postulante.user.id, name: "v1", focus: "General", estado: "disponible" }).returning();
    cvVersionId = cv?.id ?? "";
  });

  const post = (quien: AuthResponse, ruta: string, body: object = {}) => request(http).post(ruta).set("Authorization", `Bearer ${quien.token}`).send(body);
  const get = (quien: AuthResponse, ruta: string) => request(http).get(ruta).set("Authorization", `Bearer ${quien.token}`);
  const publicar = async (datos: object = {}): Promise<Vacante> => (await post(recruiter, "/vacantes", { ...VACANTE, ...datos }).expect(201)).body;
  const postularse = (vacanteId: string) => post(postulante, `/vacantes/${vacanteId}/postulaciones`, { cvVersionId });

  it("takes a vacancy from draft to closed", async () => {
    const borrador = (await post(recruiter, "/vacantes", { publicar: false, titulo: "Backend" }).expect(201)).body as Vacante;
    expect(borrador.estado).toBe("Borrador");
    await get(postulante, `/vacantes/${borrador.id}`).expect(404);

    const publicada = await request(http).patch(`/vacantes/${borrador.id}`).set("Authorization", `Bearer ${recruiter.token}`).send(VACANTE).expect(200);
    expect(publicada.body.estado).toBe("Publicada");
    await post(recruiter, `/vacantes/${borrador.id}/pausar`).expect(200);
    await post(recruiter, `/vacantes/${borrador.id}/pausar`).expect(409);
    await post(recruiter, `/vacantes/${borrador.id}/reanudar`).expect(200);
    await post(recruiter, `/vacantes/${borrador.id}/cerrar`, { confirmar: false }).expect(200);
    await post(recruiter, `/vacantes/${borrador.id}/reanudar`).expect(409);
  });

  it("lists the published vacancies to a Postulante, narrowed by the query", async () => {
    const backend = await publicar();
    await publicar({ titulo: "Go Engineer", tecnologias: ["Go"], modalidad: "Presencial" });
    await post(recruiter, "/vacantes", { publicar: false, titulo: "Borrador" }).expect(201);
    const listar = async (query = ""): Promise<VacantesPublicadas> => (await get(postulante, `/vacantes${query}`).expect(200)).body;

    const todas = await listar();
    expect(todas.items.map(({ titulo }) => titulo)).toEqual(["Go Engineer", "Backend Engineer"]);
    expect(todas.items[1]).toMatchObject({ id: backend.id, empresa: "Acme", recruiterNombre: "Rita Recruiter", ramaPropiaId: null });
    expect((await listar("?tecnologias=Node.js&modalidad=Remoto&seniority=Senior")).items).toMatchObject([{ id: backend.id }]);
    expect((await listar("?tecnologias=Node.js&modalidad=Presencial")).items).toEqual([]);
    await get(postulante, "/vacantes?modalidad=Nocturna").expect(400);

    const rama = (await postularse(backend.id).expect(201)).body as Application;
    expect((await listar("?tecnologias=Node.js")).items).toMatchObject([{ id: backend.id, ramaPropiaId: rama.id }]);

    await get(recruiter, "/vacantes").expect(403);
  });

  it("rejects publishing without the required data, or with a past date", async () => {
    await post(recruiter, "/vacantes", { publicar: true, titulo: "Backend" }).expect(400);
    const { body } = await post(recruiter, "/vacantes", { ...VACANTE, fechaVencimiento: "2020-01-01" }).expect(400);
    expect(body.codigo).toBe("FECHA_VENCIMIENTO_INVALIDA");
  });

  it("keeps each role to its own side", async () => {
    await post(postulante, "/vacantes", VACANTE).expect(403);
    await get(recruiter, "/suscripciones").expect(403);
    const { id } = await publicar();
    await post(recruiter, `/vacantes/${id}/postulaciones`, { cvVersionId }).expect(403);

    const otro = await registrar(http, { role: "recruiter" });
    await post(otro, `/vacantes/${id}/pausar`).expect(404);
  });

  it("turns an application into a branch shared with the Recruiter, who can chat but not see private data", async () => {
    const { id } = await publicar();
    const rama = (await postularse(id).expect(201)).body as Application;
    expect(rama).toMatchObject({ company: "Acme", role: "Backend Engineer", status: "Enviado", recruiter: { name: "Rita Recruiter" } });

    await post(postulante, `/branches/${rama.id}/hitos`, { ramaId: rama.id, date: "2026-12-21", status: "RRHH", note: "Pido 5000" }).expect(201);
    const vista = (await get(recruiter, `/branches/${rama.id}`).expect(200)).body as Application;
    expect(vista.status).toBe("RRHH");
    expect(JSON.stringify(vista)).not.toContain("Pido 5000");
    expect(JSON.stringify((await get(postulante, `/branches/${rama.id}`)).body)).toContain("Pido 5000");

    const detalle = (await get(postulante, `/vacantes/${id}`).expect(200)).body;
    expect(detalle).toMatchObject({ admiteRamas: true, ramaPropiaId: rama.id, recruiterNombre: "Rita Recruiter" });
  });

  it("rejects a second application, also when both arrive at once", async () => {
    const { id } = await publicar();
    const respuestas = await Promise.all([postularse(id), postularse(id)]);

    expect(respuestas.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(respuestas.find(({ status }) => status === 409)?.body).toMatchObject({ codigo: "YA_POSTULADO", ramaId: expect.any(String) });
  });

  it("rejects applying to a paused, expired or closed vacancy", async () => {
    const pausada = await publicar();
    await post(recruiter, `/vacantes/${pausada.id}/pausar`).expect(200);
    const vencida = await publicar();
    await db.update(vacantes).set({ fechaVencimiento: "2020-01-01" }).where(eq(vacantes.id, vencida.id));
    const cerrada = await publicar();
    await post(recruiter, `/vacantes/${cerrada.id}/cerrar`, { confirmar: false }).expect(200);

    for (const { id } of [pausada, vencida, cerrada]) {
      expect((await postularse(id).expect(409)).body.codigo).toBe("VACANTE_NO_ADMITE_POSTULACIONES");
    }
  });

  it("asks to confirm closing a vacancy with active branches", async () => {
    const { id } = await publicar();
    await postularse(id).expect(201);

    expect((await post(recruiter, `/vacantes/${id}/cerrar`, { confirmar: false }).expect(409)).body).toMatchObject({ codigo: "RAMAS_ACTIVAS", ramasActivas: 1 });
    await post(recruiter, `/vacantes/${id}/cerrar`, { confirmar: true }).expect(200);
  });

  it("never attaches a hand-typed application to a published vacancy", async () => {
    const { id } = await publicar();
    await post(postulante, "/branches", {
      company: "Acme",
      role: "Backend Engineer",
      status: "Enviado",
      cvVersion: "v1",
      appliedDate: "2026-12-21",
      techStack: [],
    }).expect(201);

    const mias = (await get(recruiter, "/vacantes/mias").expect(200)).body;
    expect(mias.items).toMatchObject([{ id, ramas: 0 }]);
    expect((await get(recruiter, "/branches").expect(200)).body).toEqual([]);
  });
});
