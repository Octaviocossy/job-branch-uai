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

/** What each role's default matrix serves (200) and refuses (403) on a representative read route per Modulo. */
const POR_ROL: Record<PersonaTipo, { permitidas: string[]; rechazadas: string[] }> = {
  postulante: { permitidas: ["/branches", "/cv-versions", "/analytics/overview", "/followup", "/vacantes"], rechazadas: ["/users", "/security/groups", "/backup", "/postulantes"] },
  recruiter: { permitidas: ["/branches", "/analytics/overview", "/followup", "/postulantes"], rechazadas: ["/cv-versions", "/backup", "/vacantes"] },
  administrador: { permitidas: ["/users", "/security/groups", "/backup"], rechazadas: ["/branches", "/cv-versions", "/vacantes", "/postulantes", CHAT] },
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
