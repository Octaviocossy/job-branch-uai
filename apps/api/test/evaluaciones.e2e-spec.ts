import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { INestApplication } from "@nestjs/common";
import type { Application, AuthResponse, Correccion, Evaluacion, GuardarPlantillaInput, Intento, Notificacion, PlantillaResumen, ResultadoEvaluacion } from "@repo/models";
import { eq, sql } from "drizzle-orm";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cvVersions, personaComponentes, personas, resultadosTecnologia } from "../src/database/schema/index";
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

/** The root of taking a test, which migration 0022 gives the Postulantes who already existed. */
const RENDICION = "fae5c6d8-3c8e-4808-9597-6e153ba10034";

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
    ["rejecting the candidate", () => post(recruiter, `/branches/${rama.id}/hitos`, { tipo: "Candidato Rechazado", date: "2026-12-22", observaciones: "No avanza" })],
  ])("cancels the unfinished evaluation on %s, and admits no new one", async (_caso, cerrar) => {
    await asignar(recruiter).expect(201);
    const respuesta = await cerrar();
    expect(respuesta.status).toBeLessThan(300);

    await vi.waitFor(async () => expect((await evaluaciones(postulante)).map((evaluacion) => evaluacion.estado)).toEqual(["Archivada"]), { timeout: 5000 });
    expect((await asignar(recruiter).expect(409)).body).toMatchObject({ codigo: "PROCESO_CERRADO" });
  });

  it("takes a test over HTTP: starts it, saves an answer and delivers it, without ever showing the key", async () => {
    const { body: asignada } = await asignar(recruiter).expect(201);
    const ruta = `/evaluaciones/${asignada.id}`;

    expect((await post(postulante, `${ruta}/iniciar`).expect(200)).body).toMatchObject({ estado: "EnCurso" });
    const intento = (await get(postulante, `${ruta}/intento`).expect(200)).body as Intento;
    const [pregunta] = intento.preguntas;
    expect(JSON.stringify(intento)).not.toContain("esCorrecta");
    const correcta = pregunta?.tipo === "opcion_multiple" ? pregunta.opciones.find((opcion) => opcion.texto === "Un bucle")?.id : undefined;

    const responder = (contenido: string) => request(http).put(`${ruta}/respuestas/${pregunta?.id}`).set("Authorization", `Bearer ${postulante.token}`).send({ contenido });
    expect((await responder("otra cosa").expect(400)).body).toMatchObject({ codigo: "RESPUESTA_INVALIDA" });
    expect((await responder(correcta ?? "").expect(200)).body).toMatchObject({ segundosRestantes: expect.any(Number) });
    expect(((await get(postulante, `${ruta}/intento`).expect(200)).body as Intento).preguntas[0]?.respuesta).toBe(correcta);

    const { body: entregada } = await post(postulante, `${ruta}/entregar`).expect(200);
    expect(entregada).toMatchObject({ estado: "Corregida", puntajeObtenido: 10, puntajeMaximo: 10, aprobada: true });
    expect((await responder(correcta ?? "").expect(409)).body).toMatchObject({ codigo: "TRANSICION_INVALIDA" });

    const { body: conHitos } = await get(postulante, `/branches/${rama.id}`).expect(200);
    expect(conHitos.status).toBe(rama.status);
    expect(conHitos.timeline.map((hito: { tipo: string }) => hito.tipo)).toEqual(expect.arrayContaining(["Evaluación entregada", "Evaluación corregida"]));
    await vi.waitFor(
      async () => {
        for (const quien of [postulante, recruiter]) {
          const items: Notificacion[] = (await get(quien, "/notificaciones").expect(200)).body.items;
          expect(items.map((item) => item.tipo)).toContain("RESULTADO_EVALUACION");
        }
      },
      { timeout: 5000 },
    );
  });

  it("lets no Recruiter take the test, not even the responsible one", async () => {
    const { body: asignada } = await asignar(recruiter).expect(201);
    const ruta = `/evaluaciones/${asignada.id}`;

    await post(recruiter, `${ruta}/iniciar`).expect(403);
    await get(recruiter, `${ruta}/intento`).expect(403);
    await request(http).put(`${ruta}/respuestas/${asignada.id}`).set("Authorization", `Bearer ${recruiter.token}`).send({ contenido: "x" }).expect(403);
    await post(recruiter, `${ruta}/entregar`).expect(403);
  });

  it("shows both parties the result by technology and stores it once, without the key", async () => {
    const { body: asignada } = await asignar(recruiter).expect(201);
    const ruta = `/evaluaciones/${asignada.id}`;
    await post(postulante, `${ruta}/iniciar`).expect(200);
    expect((await get(postulante, `${ruta}/resultado`).expect(409)).body).toMatchObject({ codigo: "RESULTADO_NO_DISPONIBLE" });
    await post(postulante, `${ruta}/entregar`).expect(200);

    for (const quien of [postulante, recruiter]) {
      const resultado = (await get(quien, `${ruta}/resultado`).expect(200)).body as ResultadoEvaluacion;
      expect(resultado.evaluacion).toMatchObject({ puntajeObtenido: 0, puntajeMaximo: 10, aprobada: false });
      expect(resultado.tecnologias).toEqual([{ tecnologia: "Node.js", puntajeObtenido: 0, puntajeMaximo: 10, aprobada: false }]);
      expect(JSON.stringify(resultado)).not.toContain("esCorrecta");
      // Only the Postulante reads the impact on their profile's ROI; a failed test moves none.
      expect(resultado.impacto).toEqual(quien === postulante ? { perfil: expect.any(String), antes: resultado.impacto?.despues, despues: expect.any(Number) } : null);
    }

    await get(colega, `${ruta}/resultado`).expect(404);
    await vi.waitFor(async () => expect(await db.select().from(resultadosTecnologia)).toEqual([expect.objectContaining({ evaluacionId: asignada.id, tecnologia: "Node.js" })]), {
      timeout: 5000,
    });
  });

  it("corrects a code item over HTTP and issues the verdict, the observations for the Recruiter only", async () => {
    const conCodigo: GuardarPlantillaInput = {
      ...PLANTILLA,
      titulo: "Backend con código",
      preguntas: [
        { tipo: "codigo", enunciado: "Implementá un debounce", puntaje: 10, tecnologia: null, lenguaje: "TypeScript", rubrica: "Cancela la anterior", plantillaCodigo: null },
      ],
    };
    const { body: plantilla } = await post(recruiter, "/plantillas", conCodigo).expect(201);
    await post(recruiter, `/plantillas/${plantilla.id}/publicar`).expect(200);
    plantillaId = plantilla.id;
    const { body: asignada } = await asignar(recruiter).expect(201);
    const ruta = `/evaluaciones/${asignada.id}`;
    await post(postulante, `${ruta}/iniciar`).expect(200);
    const [pregunta] = ((await get(postulante, `${ruta}/intento`).expect(200)).body as Intento).preguntas;
    await request(http).put(`${ruta}/respuestas/${pregunta?.id}`).set("Authorization", `Bearer ${postulante.token}`).send({ contenido: "const x = 1;" }).expect(200);
    expect((await get(recruiter, `${ruta}/correccion`).expect(409)).body).toMatchObject({ codigo: "TRANSICION_INVALIDA" });
    expect((await post(postulante, `${ruta}/entregar`).expect(200)).body).toMatchObject({ estado: "PendienteRevision", puntajeObtenido: null });

    await get(postulante, `${ruta}/correccion`).expect(403);
    await get(colega, `${ruta}/correccion`).expect(404);
    const correccion = (await get(recruiter, `${ruta}/correccion`).expect(200)).body as Correccion;
    const calificar = (puntaje: number) =>
      request(http)
        .put(`${ruta}/correcciones/${correccion.items[0]?.respuestaId}`)
        .set("Authorization", `Bearer ${recruiter.token}`)
        .send({ puntaje, observaciones: "No cancela la anterior" });

    expect((await post(recruiter, `${ruta}/veredicto`).expect(409)).body).toMatchObject({ codigo: "CORRECCION_INCOMPLETA" });
    expect((await calificar(11).expect(400)).body).toMatchObject({ codigo: "PUNTAJE_FUERA_DE_RANGO", message: "El puntaje tiene que estar entre 0 y 10" });
    expect((await calificar(7).expect(200)).body).toMatchObject({ puntajeParcial: 7 });
    expect((await post(recruiter, `${ruta}/veredicto`).expect(200)).body).toMatchObject({ estado: "Corregida", puntajeObtenido: 7, aprobada: true });
    expect((await calificar(8).expect(409)).body).toMatchObject({ codigo: "TRANSICION_INVALIDA" });

    const leida = JSON.stringify((await get(postulante, ruta).expect(200)).body);
    expect(leida).not.toContain("No cancela la anterior");
    expect(leida).not.toContain("Cancela la anterior");
  });

  it("migration 0022 gives an existing Postulante the root, once", async () => {
    const [persona] = await db.select().from(personas).where(eq(personas.usuarioId, postulante.user.id));
    const personaId = persona?.id ?? "";
    const raices = async () => (await db.select().from(personaComponentes).where(eq(personaComponentes.personaId, personaId))).map((raiz) => raiz.componenteId).sort();
    const completo = await raices();
    expect(completo).toContain(RENDICION);
    await db.execute(sql`delete from persona_componentes where persona_id = ${personaId} and componente_id = ${RENDICION}`);

    const migracion = readFileSync(resolve(__dirname, "../drizzle/0022_otorgar_rendicion.sql"), "utf8");

    for (let vez = 0; vez < 2; vez++) {
      for (const sentencia of migracion.split("--> statement-breakpoint")) {
        await db.execute(sql.raw(sentencia));
      }

      expect(await raices()).toEqual(completo);
    }

    const [ajena] = await db.select().from(personas).where(eq(personas.usuarioId, recruiter.user.id));
    const delRecruiter = await db
      .select()
      .from(personaComponentes)
      .where(eq(personaComponentes.personaId, ajena?.id ?? ""));
    expect(delRecruiter.map((raiz) => raiz.componenteId)).not.toContain(RENDICION);
  });
});
