import type { INestApplication } from "@nestjs/common";
import type { Application, AuthResponse, Notificacion, PostulantesConPerfil, Vacante, VacantesPublicadas } from "@repo/models";
import { eq } from "drizzle-orm";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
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

  it("takes one Feedback per interview from the Recruiter and keeps it from the Postulante", async () => {
    const { id } = await publicar();
    const rama = (await postularse(id).expect(201)).body as Application;
    await post(recruiter, `/branches/${rama.id}/hitos`, { tipo: "RRHH", date: "2026-12-21" }).expect(201);
    const antes = (await get(recruiter, `/branches/${rama.id}`).expect(200)).body as Application;
    const ruta = `/branches/${rama.id}/hitos/${antes.timeline.at(-1)?.id}/feedback`;
    const feedback = { scoreTecnico: 4, scoreCultura: 5, fortalezas: "Comunica bien", debilidades: "Poca nube", veredicto: "Avanza", habilidadesFaltantes: ["AWS"] };

    await post(recruiter, ruta, { ...feedback, scoreTecnico: 6 }).expect(400);
    await post(postulante, ruta, feedback).expect(404);
    const guardado = (await post(recruiter, ruta, feedback).expect(201)).body;
    expect(guardado).toMatchObject({ ...feedback, tipoEntrevista: "RRHH", fechaEntrevista: "2026-12-21" });
    const repetido = await post(recruiter, ruta, feedback).expect(409);
    expect(repetido.body.codigo).toBe("FEEDBACK_EXISTENTE");
    expect((await get(recruiter, ruta).expect(200)).body).toEqual(guardado);

    // The Postulante of a published branch reads neither the Feedback nor that there is one (invariant 26).
    await get(postulante, ruta).expect(404);
    const vista = (await get(postulante, `/branches/${rama.id}`).expect(200)).body as Application;
    expect(vista.timeline.map(({ tieneFeedback }) => tieneFeedback)).toEqual([false, false, false]);
    expect((await get(postulante, "/analytics/overview").expect(200)).body.gaps).toEqual([]);
    expect((await get(recruiter, "/analytics/overview").expect(200)).body.gaps).toMatchObject([{ skill: "AWS", missingCount: 1 }]);
  });

  it("refuses to clone a published branch as an external one", async () => {
    const { id } = await publicar();
    const rama = (await postularse(id).expect(201)).body as Application;

    const { body } = await post(recruiter, `/branches/${rama.id}/clone`, { destino: "externa", company: "Otra", role: "Backend" }).expect(400);

    expect(body.codigo).toBe("DESTINO_DE_CLON_INVALIDO");
  });

  it("turns an application into a branch that both read and only the Recruiter works on", async () => {
    const { id } = await publicar();
    const rama = (await postularse(id).expect(201)).body as Application;
    expect(rama).toMatchObject({ company: "Acme", role: "Backend Engineer", status: "Enviado", responsable: { nombre: "Rita Recruiter" }, puedeGestionar: false });
    const hito = { tipo: "RRHH", date: "2026-12-21", observaciones: "Pide más experiencia" };

    await post(postulante, `/branches/${rama.id}/hitos`, hito).expect(404);
    await post(postulante, `/branches/${rama.id}/archive`, { motivo: "Ya no me interesa" }).expect(404);
    await post(postulante, `/branches/${rama.id}/clone`, { destino: "publicada", vacanteId: id }).expect(404);
    await post(recruiter, `/branches/${rama.id}/hitos`, { tipo: "Candidato Rechazado", date: "2026-12-21" }).expect(400);
    await post(recruiter, `/branches/${rama.id}/hitos`, hito).expect(201);

    const vista = (await get(postulante, `/branches/${rama.id}`).expect(200)).body as Application;
    expect(vista).toMatchObject({ status: "RRHH", archived: false });
    // The Postulante reads the stage, the date and the author, never the Recruiter's text (invariant 25).
    expect(vista.timeline.at(-1)).toMatchObject({ tipo: "RRHH", date: "2026-12-21", emisor: { usuarioId: recruiter.user.id, nombre: "Rita Recruiter" } });
    expect(JSON.stringify(vista)).not.toContain(hito.observaciones);

    const delRecruiter = (await get(recruiter, `/branches/${rama.id}`).expect(200)).body as Application;
    expect(delRecruiter).toMatchObject({ postulante: { usuarioId: postulante.user.id }, puedeGestionar: true });
    expect(delRecruiter.timeline.at(-1)?.observaciones).toBe(hito.observaciones);

    const detalle = (await get(postulante, `/vacantes/${id}`).expect(200)).body;
    expect(detalle).toMatchObject({ admiteRamas: true, ramaPropiaId: rama.id, recruiterNombre: "Rita Recruiter" });

    await post(recruiter, `/branches/${rama.id}/archive`).expect(400);
    const archivada = (await post(recruiter, `/branches/${rama.id}/archive`, { motivo: "Búsqueda cancelada" }).expect(201)).body as Application;
    expect(archivada).toMatchObject({ status: "RRHH", archived: true });
    expect((await post(recruiter, `/branches/${rama.id}/hitos`, hito).expect(409)).body.codigo).toBe("POSTULACION_ARCHIVADA");
    expect(JSON.stringify((await get(postulante, `/branches/${rama.id}`).expect(200)).body)).not.toContain("Búsqueda cancelada");
  });

  it("lets a Recruiter open a branch for a Postulante with an Output Profile, who is notified", async () => {
    const { id } = await publicar();
    const agregar = (quien: AuthResponse) => post(quien, `/vacantes/${id}/candidatos`, { postulanteId: postulante.user.id });
    expect((await agregar(recruiter).expect(409)).body.codigo).toBe("SIN_PERFIL_SALIDA");

    await db.update(cvVersions).set({ esPerfilSalida: true, estado: "seleccionado_salida" }).where(eq(cvVersions.id, cvVersionId));
    const candidatos = (await get(recruiter, "/postulantes").expect(200)).body as PostulantesConPerfil;
    expect(candidatos.items).toMatchObject([{ usuarioId: postulante.user.id, perfil: { nombre: "v1" } }]);
    await get(postulante, "/postulantes").expect(403);
    await agregar(postulante).expect(403);

    const rama = (await agregar(recruiter).expect(201)).body as Application;
    expect(rama).toMatchObject({ postulante: { usuarioId: postulante.user.id }, responsable: { nombre: "Rita Recruiter" }, cvVersion: "v1", puedeGestionar: true });
    expect((await agregar(recruiter).expect(409)).body).toMatchObject({ codigo: "YA_POSTULADO", ramaId: rama.id });

    const [aviso] = await vi.waitFor(
      async () => {
        const items: Notificacion[] = (await get(postulante, "/notificaciones").expect(200)).body.items;
        expect(items).toHaveLength(1);
        return items;
      },
      { timeout: 5000 },
    );
    expect(aviso).toMatchObject({ titulo: "Nueva postulación: Backend Engineer", mensaje: "Un reclutador inició un proceso tuyo en Acme.", idOrigen: rama.id });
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
      cvVersionId,
      appliedDate: "2026-12-21",
      techStack: [],
    }).expect(201);

    const mias = (await get(recruiter, "/vacantes/mias").expect(200)).body;
    expect(mias.items).toMatchObject([{ id, ramas: 0 }]);
    expect((await get(recruiter, "/branches").expect(200)).body).toEqual([]);
  });
});
