import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { INestApplication } from "@nestjs/common";
import type { AuthResponse, GuardarPlantillaInput, PlantillaResumen, PlantillaTest } from "@repo/models";
import { eq, sql } from "drizzle-orm";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { personaComponentes, personas } from "../src/database/schema/index";
import { createTestApp } from "./setup/app";
import { login, registrar } from "./setup/auth";
import { makeTestDb, truncateAll } from "./setup/db";

/** The root "Evaluaciones técnicas", as `catalogo-matriz.ts` and migration 0018 name it. */
const EVALUACIONES = "a7774703-cf9a-4d44-bebc-05e9168df97a";
const NADA = "00000000-0000-4000-8000-000000000000";

const PLANTILLA: GuardarPlantillaInput = {
  titulo: "Backend semi senior",
  descripcion: "Node y bases de datos",
  tecnologias: ["Node.js", "PostgreSQL"],
  duracionMinutos: 60,
  puntajeAprobacion: 60,
  preguntas: [
    {
      tipo: "opcion_multiple",
      enunciado: "¿Qué es el event loop?",
      puntaje: 40,
      tecnologia: "Node.js",
      opciones: [
        { texto: "Un bucle", esCorrecta: true },
        { texto: "Un hilo", esCorrecta: false },
      ],
    },
    { tipo: "codigo", enunciado: "Escribí una consulta paginada", puntaje: 60, tecnologia: "PostgreSQL", lenguaje: "SQL", rubrica: "Usa un cursor", plantillaCodigo: null },
  ],
};

describe("Banco de tests (e2e)", () => {
  const { pool, db } = makeTestDb();
  let app: INestApplication;
  let http: Awaited<ReturnType<typeof createTestApp>>["http"];
  let recruiter: AuthResponse;
  let colega: AuthResponse;
  let postulante: AuthResponse;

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
  });

  const post = (quien: AuthResponse, ruta: string, body: object = {}) => request(http).post(ruta).set("Authorization", `Bearer ${quien.token}`).send(body);
  const patch = (quien: AuthResponse, ruta: string, body: object) => request(http).patch(ruta).set("Authorization", `Bearer ${quien.token}`).send(body);
  const borrar = (quien: AuthResponse, ruta: string) => request(http).delete(ruta).set("Authorization", `Bearer ${quien.token}`);
  const get = (quien: AuthResponse, ruta: string) => request(http).get(ruta).set("Authorization", `Bearer ${quien.token}`);
  const banco = async (quien: AuthResponse): Promise<PlantillaResumen[]> => (await get(quien, "/plantillas").expect(200)).body;

  it("is closed to a Postulante", async () => {
    await get(postulante, "/plantillas").expect(403);
    await get(postulante, `/plantillas/${NADA}`).expect(403);
    await post(postulante, "/plantillas", PLANTILLA).expect(403);
    await patch(postulante, `/plantillas/${NADA}`, PLANTILLA).expect(403);
    await post(postulante, `/plantillas/${NADA}/publicar`).expect(403);
    await post(postulante, `/plantillas/${NADA}/derivar`).expect(403);
    await post(postulante, `/plantillas/${NADA}/archivar`).expect(403);
    await borrar(postulante, `/plantillas/${NADA}`).expect(403);
  });

  it("takes a template from draft to archived, through a new version", async () => {
    const incompleta = { ...PLANTILLA, tecnologias: [], preguntas: [] };
    const borrador = (await post(recruiter, "/plantillas", incompleta).expect(201)).body as PlantillaTest;
    expect(borrador).toMatchObject({ estado: "Borrador", version: "1.0" });

    const rechazo = await post(recruiter, `/plantillas/${borrador.id}/publicar`).expect(400);
    expect(rechazo.body).toMatchObject({ codigo: "PLANTILLA_INCOMPLETA" });
    expect(rechazo.body.problemas.map((problema: { campo: string }) => problema.campo)).toEqual(["tecnologias", "preguntas", "puntajeAprobacion"]);

    await patch(recruiter, `/plantillas/${borrador.id}`, PLANTILLA).expect(200);
    const publicada = (await post(recruiter, `/plantillas/${borrador.id}/publicar`).expect(200)).body as PlantillaTest;
    expect(publicada).toMatchObject({ estado: "Activa", modalidad: "Mixta", puntajeTotal: 100 });

    // One bank with no owner: every Recruiter sees it.
    expect((await banco(colega)).map((plantilla) => plantilla.id)).toEqual([borrador.id]);

    await patch(colega, `/plantillas/${borrador.id}`, { ...PLANTILLA, puntajeAprobacion: 101 }).expect(400);

    const derivada = (await post(colega, `/plantillas/${borrador.id}/derivar`).expect(201)).body as PlantillaTest;
    expect(derivada).toMatchObject({ estado: "Borrador", version: "1.1" });
    await post(colega, `/plantillas/${derivada.id}/publicar`).expect(200);
    expect((await get(recruiter, `/plantillas/${borrador.id}`).expect(200)).body).toMatchObject({ estado: "Archivada" });

    await patch(recruiter, `/plantillas/${borrador.id}`, PLANTILLA).expect(409);
    await post(recruiter, `/plantillas/${borrador.id}/publicar`).expect(409);
    await borrar(recruiter, `/plantillas/${borrador.id}`).expect(409);

    const archivada = await post(recruiter, `/plantillas/${derivada.id}/archivar`).expect(200);
    expect(archivada.body).toMatchObject({ estado: "Archivada" });
  });

  it("deletes a draft, and answers 404 for what does not exist", async () => {
    const borrador = (await post(recruiter, "/plantillas", PLANTILLA).expect(201)).body as PlantillaTest;

    await borrar(recruiter, `/plantillas/${borrador.id}`).expect(204);

    const respuesta = await get(recruiter, `/plantillas/${borrador.id}`).expect(404);
    expect(respuesta.body).toMatchObject({ codigo: "PLANTILLA_NO_ENCONTRADA" });
    await post(recruiter, `/plantillas/${NADA}/derivar`).expect(404);
  });

  it("refuses a question with a technology outside the template's", async () => {
    await post(recruiter, "/plantillas", { ...PLANTILLA, tecnologias: ["Node.js"] }).expect(400);
  });

  it("migration 0018 gives an existing Recruiter the root, once", async () => {
    const [persona] = await db.select().from(personas).where(eq(personas.usuarioId, recruiter.user.id));
    const personaId = persona?.id ?? "";
    const raices = async () => (await db.select().from(personaComponentes).where(eq(personaComponentes.personaId, personaId))).map((raiz) => raiz.componenteId).sort();
    const completo = await raices();
    expect(completo).toContain(EVALUACIONES);
    await db.execute(sql`delete from persona_componentes where persona_id = ${personaId} and componente_id = ${EVALUACIONES}`);

    const migracion = readFileSync(resolve(__dirname, "../drizzle/0018_otorgar_evaluaciones.sql"), "utf8");

    for (let vez = 0; vez < 2; vez++) {
      for (const sentencia of migracion.split("--> statement-breakpoint")) {
        await db.execute(sql.raw(sentencia));
      }

      expect(await raices()).toEqual(completo);
    }

    const token = await login(http, recruiter.user.email, "Password#123");
    await request(http).get("/plantillas").set("Authorization", `Bearer ${token}`).expect(200);

    const [ajena] = await db.select().from(personas).where(eq(personas.usuarioId, postulante.user.id));
    const delPostulante = await db
      .select()
      .from(personaComponentes)
      .where(eq(personaComponentes.personaId, ajena?.id ?? ""));
    expect(delPostulante.map((raiz) => raiz.componenteId)).not.toContain(EVALUACIONES);
  });
});
