import type { INestApplication } from "@nestjs/common";
import type { Application, AuthResponse, Evaluacion, GuardarPlantillaInput, Notificacion, PlantillaResumen } from "@repo/models";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cvVersions } from "../src/database/schema/index";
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

const PLANTILLA: GuardarPlantillaInput = {
  titulo: "Backend semi senior",
  descripcion: null,
  tecnologias: ["Node.js"],
  duracionMinutos: 60,
  puntajeAprobacion: 6,
  preguntas: [
    {
      tipo: "opcion_multiple",
      enunciado: "¿Qué es el event loop?",
      puntaje: 10,
      tecnologia: "Node.js",
      opciones: [
        { texto: "Un bucle", esCorrecta: true },
        { texto: "Un hilo", esCorrecta: false },
      ],
    },
  ],
};

const FECHA_LIMITE = "2099-01-31T23:59:00-03:00";

describe("Evaluaciones técnicas (e2e)", () => {
  const { pool, db } = makeTestDb();
  let app: INestApplication;
  let http: Awaited<ReturnType<typeof createTestApp>>["http"];
  let recruiter: AuthResponse;
  let colega: AuthResponse;
  let postulante: AuthResponse;
  let rama: Application;
  let plantillaId: string;

  const post = (quien: AuthResponse, ruta: string, body: object = {}) => request(http).post(ruta).set("Authorization", `Bearer ${quien.token}`).send(body);
  const get = (quien: AuthResponse, ruta: string) => request(http).get(ruta).set("Authorization", `Bearer ${quien.token}`);
  const asignar = (quien: AuthResponse, fechaLimite = FECHA_LIMITE) => post(quien, "/evaluaciones", { ramaId: rama.id, plantillaId, fechaLimite });
  const evaluaciones = async (quien: AuthResponse): Promise<Evaluacion[]> => (await get(quien, `/evaluaciones?ramaId=${rama.id}`).expect(200)).body;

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
    recruiter = await registrar(http, { role: "recruiter" });
    colega = await registrar(http, { role: "recruiter" });
    postulante = await registrar(http);

    const [cv] = await db.insert(cvVersions).values({ usuarioId: postulante.user.id, name: "v1", focus: "General", estado: "disponible" }).returning();
    const { body: vacante } = await post(recruiter, "/vacantes", VACANTE).expect(201);
    rama = (await post(postulante, `/vacantes/${vacante.id}/postulaciones`, { cvVersionId: cv?.id }).expect(201)).body;
    const { body: plantilla } = await post(recruiter, "/plantillas", PLANTILLA).expect(201);
    plantillaId = plantilla.id;
    await post(recruiter, `/plantillas/${plantillaId}/publicar`).expect(200);
  });

  it("offers the responsible Recruiter the compatible templates, and nobody else", async () => {
    const compatibles = (await get(recruiter, `/evaluaciones/plantillas?ramaId=${rama.id}`).expect(200)).body as PlantillaResumen[];

    expect(compatibles.map((plantilla) => plantilla.id)).toEqual([plantillaId]);
    await get(colega, `/evaluaciones/plantillas?ramaId=${rama.id}`).expect(404);
    await get(postulante, `/evaluaciones/plantillas?ramaId=${rama.id}`).expect(403);
  });

  it("assigns it: a Hito both parties read, the same status, and one notice that opens the evaluation", async () => {
    const { body: asignada } = await asignar(recruiter).expect(201);

    expect(asignada).toMatchObject({ estado: "Asignada", ramaId: rama.id, puesto: "Backend Engineer", empresa: "Acme", puedeCorregir: true });
    expect(await evaluaciones(postulante)).toEqual([{ ...asignada, puedeCorregir: false }]);
    expect((await get(postulante, `/evaluaciones/${asignada.id}`).expect(200)).body).toMatchObject({ id: asignada.id });

    const { body: conHito } = await get(postulante, `/branches/${rama.id}`).expect(200);
    expect(conHito.status).toBe(rama.status);
    expect(conHito.timeline.at(-1)).toMatchObject({ tipo: "Evaluación asignada", observaciones: 'Test "Backend semi senior" v1.0, para entregar hasta el 31/01/2099, 23:59.' });

    const avisos = await vi.waitFor(
      async () => {
        const items: Notificacion[] = (await get(postulante, "/notificaciones").expect(200)).body.items;
        expect(items.map((item) => item.tipo)).toEqual(["EVALUACION_PENDIENTE"]);

        return items;
      },
      { timeout: 5000 },
    );
    expect(avisos[0]).toMatchObject({ tipoOrigen: "Evaluacion", idOrigen: asignada.id });
    expect((await post(postulante, `/notificaciones/${avisos[0]?.id}/abrir`).expect(200)).body).toMatchObject({ accesible: true });
  });

  it("hides the branch and the evaluation from a Recruiter who is not responsible", async () => {
    await asignar(colega).expect(404);
    const { body: asignada } = await asignar(recruiter).expect(201);

    await get(colega, `/evaluaciones/${asignada.id}`).expect(404);
    expect(await evaluaciones(colega)).toEqual([]);
  });

  it("refuses a past deadline and a second current evaluation of the same template, and then freezes it", async () => {
    await asignar(recruiter, "2020-01-01T00:00:00Z").expect(400);
    await asignar(recruiter).expect(201);

    expect((await asignar(recruiter).expect(409)).body).toMatchObject({ codigo: "EVALUACION_VIGENTE" });
    const edicion = await request(http).patch(`/plantillas/${plantillaId}`).set("Authorization", `Bearer ${recruiter.token}`).send(PLANTILLA).expect(409);
    expect(edicion.body).toMatchObject({ codigo: "PLANTILLA_EN_USO" });
  });

  it.each([
    ["archiving the branch", () => post(recruiter, `/branches/${rama.id}/archive`, { motivo: "Sin respuesta" })],
    ["rejecting the candidate", () => post(recruiter, `/branches/${rama.id}/hitos`, { tipo: "Candidato Rechazado", date: "2026-12-22" })],
  ])("cancels the unfinished evaluation on %s, and admits no new one", async (_caso, cerrar) => {
    await asignar(recruiter).expect(201);
    const respuesta = await cerrar();
    expect(respuesta.status).toBeLessThan(300);

    await vi.waitFor(async () => expect((await evaluaciones(postulante)).map((evaluacion) => evaluacion.estado)).toEqual(["Archivada"]), { timeout: 5000 });
    expect((await asignar(recruiter).expect(409)).body).toMatchObject({ codigo: "PROCESO_CERRADO" });
  });
});
