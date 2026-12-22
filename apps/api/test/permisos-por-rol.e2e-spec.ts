import type { INestApplication } from "@nestjs/common";
import type { PersonaTipo } from "@repo/models";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApp } from "./setup/app";
import { crearAdministrador, DEFAULT_PASSWORD, login, registrar } from "./setup/auth";
import { makeTestDb, type TestDatabase, truncateAll } from "./setup/db";

/** A chat of a branch that does not exist: 404 past the permission check, 403 when the check refuses. */
const CHAT = "/chat/00000000-0000-4000-8000-000000000000/messages";

/** Adding a candidate to a vacancy that does not exist, a Postulante that does not exist either. */
const CANDIDATOS = "/vacantes/00000000-0000-4000-8000-000000000000/candidatos";
const CANDIDATO = { postulanteId: "00000000-0000-4000-8000-000000000000" };

/** Editing, unarchiving and opening a CvVersion that does not exist, and the CV of a branch that does not either. */
const CV_VERSION = "/cv-versions/00000000-0000-4000-8000-000000000000";
const CV_DE_RAMA = "/branches/00000000-0000-4000-8000-000000000000/cv";

/** Reassigning and reactivating a branch that does not exist: 404 past the permission check. */
const REASIGNAR = "/admin/branches/00000000-0000-4000-8000-000000000000/reassign";
const REACTIVAR = "/admin/branches/00000000-0000-4000-8000-000000000000/reactivate";
const RECRUITER = { recruiterId: "00000000-0000-4000-8000-000000000000" };

/** The Feedback of a Hito of a branch that does not exist: 404 past the permission check. */
const FEEDBACK = "/branches/00000000-0000-4000-8000-000000000000/hitos/00000000-0000-4000-8000-000000000000/feedback";

/** Choosing a template for, and assigning one to, a branch that does not exist: 404 past the permission check. */
const PLANTILLAS_DE_RAMA = "/evaluaciones/plantillas?ramaId=00000000-0000-4000-8000-000000000000";
const ASIGNACION = { ramaId: "00000000-0000-4000-8000-000000000000", plantillaId: "00000000-0000-4000-8000-000000000000", fechaLimite: "2099-01-01T00:00:00Z" };

/** Taking a test that does not exist: 404 past the permission check. */
const RENDIR = "/evaluaciones/00000000-0000-4000-8000-000000000000";
const RESPUESTA = `${RENDIR}/respuestas/00000000-0000-4000-8000-000000000000`;
const CORRECCION_DE_ITEM = `${RENDIR}/correcciones/00000000-0000-4000-8000-000000000000`;

/** What each role's default matrix serves (200) and refuses (403) on a representative read route per Modulo. */
const POR_ROL: Record<PersonaTipo, { permitidas: string[]; rechazadas: string[] }> = {
  postulante: {
    permitidas: ["/branches", "/cv-versions", "/analytics/overview", "/followup", "/vacantes", "/evaluaciones"],
    rechazadas: ["/users", "/security/groups", "/backup", "/postulantes", "/admin/branches", "/recruiters", "/personas/me", "/plantillas"],
  },
  recruiter: {
    permitidas: ["/branches", "/analytics/overview", "/followup", "/postulantes", "/personas/me", "/plantillas", "/evaluaciones"],
    rechazadas: ["/cv-versions", "/backup", "/vacantes", "/admin/branches", "/recruiters"],
  },
  administrador: {
    permitidas: ["/users", "/security/groups", "/backup", "/admin/branches", "/recruiters"],
    rechazadas: ["/branches", "/cv-versions", "/vacantes", "/postulantes", "/personas/me", "/plantillas", "/evaluaciones", CHAT],
  },
};

describe("Permissions by role (e2e)", () => {
  let app: INestApplication;
  let http: ReturnType<INestApplication["getHttpServer"]>;
  let db: TestDatabase;
  let pool: ReturnType<typeof makeTestDb>["pool"];
  let tokens: Record<PersonaTipo, string>;

  beforeAll(async () => {
    ({ app, http } = await createTestApp());
    ({ db, pool } = makeTestDb());

    // The routes below only read, so one account per role serves every case and the tokens stay live.
    await truncateAll(db);

    const administrador = { email: "admin@example.com", password: DEFAULT_PASSWORD };
    await crearAdministrador(app, administrador.email, administrador.password);

    tokens = {
      postulante: (await registrar(http, { role: "postulante" })).token,
      recruiter: (await registrar(http, { role: "recruiter" })).token,
      administrador: await login(http, administrador.email, administrador.password),
    };
  });

  afterAll(async () => {
    await truncateAll(db);
    await app.close();
    await pool.end();
  });

  const get = (rol: PersonaTipo, ruta: string) => request(http).get(ruta).set("Authorization", `Bearer ${tokens[rol]}`);

  const post = (rol: PersonaTipo, ruta: string, body: object = {}) => request(http).post(ruta).set("Authorization", `Bearer ${tokens[rol]}`).send(body);
  const editarDatos = (rol: PersonaTipo) => request(http).patch("/personas/me").set("Authorization", `Bearer ${tokens[rol]}`).send({ linkedin: null });

  const editarCv = (rol: PersonaTipo) => request(http).patch(CV_VERSION).set("Authorization", `Bearer ${tokens[rol]}`).send({ focus: "Backend" });

  it("postulante passes the permission check of editing, unarchiving and opening a CV version", async () => {
    expect((await editarCv("postulante")).status).toBe(404);
    expect((await post("postulante", `${CV_VERSION}/unarchive`)).status).toBe(404);
    expect((await get("postulante", `${CV_VERSION}/file`)).status).toBe(404);
  });

  it.each(["recruiter", "administrador"] as const)("%s cannot edit, unarchive or open a CV version", async (rol) => {
    expect((await editarCv(rol)).status).toBe(403);
    expect((await post(rol, `${CV_VERSION}/unarchive`)).status).toBe(403);
    expect((await get(rol, `${CV_VERSION}/file`)).status).toBe(403);
  });

  it("recruiter passes the permission check of choosing and assigning a test", async () => {
    expect((await get("recruiter", PLANTILLAS_DE_RAMA)).status).toBe(404);
    expect((await post("recruiter", "/evaluaciones", ASIGNACION)).status).toBe(404);
  });

  it.each(["postulante", "administrador"] as const)("%s cannot choose or assign a test", async (rol) => {
    expect((await get(rol, PLANTILLAS_DE_RAMA)).status).toBe(403);
    expect((await post(rol, "/evaluaciones", ASIGNACION)).status).toBe(403);
  });

  const calificar = (rol: PersonaTipo) => request(http).put(CORRECCION_DE_ITEM).set("Authorization", `Bearer ${tokens[rol]}`).send({ puntaje: 1, observaciones: "x" });

  it("recruiter passes the permission check of correcting a test", async () => {
    expect((await get("recruiter", `${RENDIR}/correccion`)).status).toBe(404);
    expect((await calificar("recruiter")).status).toBe(404);
    expect((await post("recruiter", `${RENDIR}/veredicto`)).status).toBe(404);
  });

  it.each(["postulante", "administrador"] as const)("%s cannot correct a test", async (rol) => {
    expect((await get(rol, `${RENDIR}/correccion`)).status).toBe(403);
    expect((await calificar(rol)).status).toBe(403);
    expect((await post(rol, `${RENDIR}/veredicto`)).status).toBe(403);
  });

  it.each(["postulante", "recruiter"] as const)("%s passes the permission check of reading a result", async (rol) => {
    expect((await get(rol, `${RENDIR}/resultado`)).status).toBe(404);
  });

  it("administrador cannot read a result", async () => {
    expect((await get("administrador", `${RENDIR}/resultado`)).status).toBe(403);
  });

  const responder = (rol: PersonaTipo) => request(http).put(RESPUESTA).set("Authorization", `Bearer ${tokens[rol]}`).send({ contenido: "x" });

  it("postulante passes the permission check of taking a test", async () => {
    expect((await post("postulante", `${RENDIR}/iniciar`)).status).toBe(404);
    expect((await get("postulante", `${RENDIR}/intento`)).status).toBe(404);
    expect((await responder("postulante")).status).toBe(404);
    expect((await post("postulante", `${RENDIR}/entregar`)).status).toBe(404);
  });

  it.each(["recruiter", "administrador"] as const)("%s cannot take a test", async (rol) => {
    expect((await post(rol, `${RENDIR}/iniciar`)).status).toBe(403);
    expect((await get(rol, `${RENDIR}/intento`)).status).toBe(403);
    expect((await responder(rol)).status).toBe(403);
    expect((await post(rol, `${RENDIR}/entregar`)).status).toBe(403);
  });

  it("recruiter passes the permission check of opening the CV of a branch", async () => {
    expect((await get("recruiter", CV_DE_RAMA)).status).toBe(404);
  });

  it.each(["postulante", "administrador"] as const)("%s cannot open the CV of a branch", async (rol) => {
    expect((await get(rol, CV_DE_RAMA)).status).toBe(403);
  });

  it.each(["postulante", "recruiter"] as const)("%s cannot reassign or reactivate a branch", async (rol) => {
    expect((await post(rol, REASIGNAR, RECRUITER)).status).toBe(403);
    expect((await post(rol, REACTIVAR)).status).toBe(403);
  });

  it("administrador passes the permission check of reassigning and reactivating", async () => {
    expect((await post("administrador", REASIGNAR, RECRUITER)).status).toBe(404);
    expect((await post("administrador", REACTIVAR)).status).toBe(404);
  });

  it.each(["postulante", "recruiter"] as const)("%s passes the permission check of reading a Feedback", async (rol) => {
    expect((await get(rol, FEEDBACK)).status).toBe(404);
  });

  it("administrador cannot read a Feedback", async () => {
    expect((await get("administrador", FEEDBACK)).status).toBe(403);
  });

  it("recruiter edits their own contact data", async () => {
    expect((await editarDatos("recruiter")).status).toBe(200);
  });

  it.each(["postulante", "administrador"] as const)("%s has no contact data to edit", async (rol) => {
    expect((await editarDatos(rol)).status).toBe(403);
  });

  it.each(["postulante", "recruiter"] as const)("%s passes the chat's permission check", async (rol) => {
    expect((await get(rol, CHAT)).status).toBe(404);
  });

  it.each(["postulante", "recruiter"] as const)("%s cannot restore a backup", async (rol) => {
    const response = await request(http).post("/backup/missing.json/restore").set("Authorization", `Bearer ${tokens[rol]}`);

    expect(response.status).toBe(403);
  });

  const agregarCandidato = (rol: PersonaTipo) => request(http).post(CANDIDATOS).set("Authorization", `Bearer ${tokens[rol]}`).send(CANDIDATO);

  it("recruiter passes the permission check of adding a candidate", async () => {
    const response = await agregarCandidato("recruiter");

    expect(response.body).toMatchObject({ codigo: "SIN_PERFIL_SALIDA" });
  });

  it.each(["postulante", "administrador"] as const)("%s cannot add a candidate", async (rol) => {
    expect((await agregarCandidato(rol)).status).toBe(403);
  });

  for (const [rol, { permitidas, rechazadas }] of Object.entries(POR_ROL) as [PersonaTipo, (typeof POR_ROL)[PersonaTipo]][]) {
    describe(rol, () => {
      it.each(permitidas)("GET %s is served", async (ruta) => {
        const response = await get(rol, ruta);

        expect(response.status).toBe(200);
      });

      it.each(rechazadas)("GET %s is forbidden", async (ruta) => {
        const response = await get(rol, ruta);

        expect(response.status).toBe(403);
      });
    });
  }
});
