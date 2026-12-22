import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { resolve } from "node:path";
import type { INestApplication } from "@nestjs/common";
import type { AuthResponse, Notificacion, PreferenciaNotificacion } from "@repo/models";
import { eq, sql } from "drizzle-orm";
import { io, type Socket } from "socket.io-client";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cvVersions, personaComponentes, personas, preferenciasNotificacion } from "../src/database/schema/index";
import { RecordatoriosJob } from "../src/modules/followup/application/jobs/recordatorios.job";
import { DespacharPendientesJob } from "../src/modules/notificaciones/application/jobs/despachar-pendientes.job";
import type { Email } from "../src/modules/notificaciones/domain/canales";
import { createTestApp } from "./setup/app";
import { login, registrar } from "./setup/auth";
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

describe("Notificaciones (e2e)", () => {
  const { pool, db } = makeTestDb();
  let app: INestApplication;
  let http: Awaited<ReturnType<typeof createTestApp>>["http"];
  let emails: Email[];
  let recruiter: AuthResponse;
  let postulante: AuthResponse;

  beforeAll(async () => {
    ({ app, http, emails } = await createTestApp());
    await app.listen(0);
  });

  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  beforeEach(async () => {
    await truncateAll(db);
    emails.length = 0;
    recruiter = await registrar(http, { role: "recruiter" });
    postulante = await registrar(http);
  });

  const post = (quien: AuthResponse, ruta: string, body: object = {}) => request(http).post(ruta).set("Authorization", `Bearer ${quien.token}`).send(body);
  const get = (quien: AuthResponse, ruta: string) => request(http).get(ruta).set("Authorization", `Bearer ${quien.token}`);
  const bandeja = async (quien: AuthResponse): Promise<Notificacion[]> => (await get(quien, "/notificaciones").expect(200)).body.items;
  const esperar = (quien: AuthResponse, cantidad: number) =>
    vi.waitFor(
      async () => {
        const items = await bandeja(quien);
        expect(items).toHaveLength(cantidad);
        return items;
      },
      { timeout: 5000 },
    );
  const alertar = (quien: AuthResponse, tecnologias: string[]) => post(quien, "/suscripciones", { tecnologias, modalidad: null, seniority: null }).expect(201);
  const conectar = (token: string): Socket =>
    io(`http://127.0.0.1:${(http.address() as AddressInfo).port}`, { auth: { token }, transports: ["websocket"], reconnection: false, forceNew: true });

  it("notifies a matching Postulante once, nobody else, and not again on renewal", async () => {
    const otro = await registrar(http);
    await alertar(postulante, ["Node.js", "Go"]);
    await alertar(postulante, ["Node.js"]);
    await alertar(otro, ["PHP"]);

    const { body: vacante } = await post(recruiter, "/vacantes", VACANTE).expect(201);
    const [notificacion] = await esperar(postulante, 1);
    expect(notificacion).toMatchObject({ tipo: "NUEVA_VACANTE", estado: "Entregada", idOrigen: vacante.id });

    await db.execute(sql`update vacantes set fecha_vencimiento = '2020-01-01' where id = ${vacante.id}`);
    await post(recruiter, `/vacantes/${vacante.id}/renovar`, { fechaVencimiento: "2099-06-01" }).expect(200);
    await app.get(DespacharPendientesJob).ejecutar();

    expect(await bandeja(postulante)).toHaveLength(1);
    expect(await bandeja(otro)).toHaveLength(0);
    const alertas = (await get(postulante, "/suscripciones").expect(200)).body;
    expect(alertas.items.map((item: { vacantesNotificadas: number }) => item.vacantesNotificadas)).toEqual([1, 1]);
  });

  it("notifies the other party of a change of state and of each chat message", async () => {
    const [cv] = await db.insert(cvVersions).values({ usuarioId: postulante.user.id, name: "v1", focus: "General", estado: "disponible" }).returning();
    const { body: vacante } = await post(recruiter, "/vacantes", VACANTE).expect(201);
    const { body: rama } = await post(postulante, `/vacantes/${vacante.id}/postulaciones`, { cvVersionId: cv?.id }).expect(201);

    await post(recruiter, `/branches/${rama.id}/hitos`, { tipo: "RRHH", date: "2026-12-21" }).expect(201);
    expect((await esperar(postulante, 1))[0]).toMatchObject({ tipo: "CAMBIO_ESTADO_RAMA", tipoOrigen: "Rama", idOrigen: rama.id });

    await post(postulante, `/chat/${rama.id}/messages`, { contenido: "Texto privado del chat" }).expect(201);
    const [mensaje] = await esperar(recruiter, 1);
    expect(mensaje).toMatchObject({ tipo: "MENSAJE_RECIBIDO", tipoOrigen: "Chat", idOrigen: rama.id });
    expect(JSON.stringify(mensaje)).not.toContain("Texto privado");

    expect((await post(recruiter, `/notificaciones/${mensaje?.id}/abrir`).expect(200)).body).toMatchObject({ accesible: true, notificacion: { estado: "Leída" } });
  });

  it("lets the Recruiter who is reminded resolve the follow-up, and nobody else", async () => {
    const [cv] = await db.insert(cvVersions).values({ usuarioId: postulante.user.id, name: "v1", focus: "General", estado: "disponible" }).returning();
    const { body: vacante } = await post(recruiter, "/vacantes", VACANTE).expect(201);
    const { body: rama } = await post(postulante, `/vacantes/${vacante.id}/postulaciones`, { cvVersionId: cv?.id }).expect(201);
    await db.execute(sql`update applications set last_updated = '2020-01-01' where id = ${rama.id}`);
    const seguimientos = async (quien: AuthResponse): Promise<{ ramaId: string }[]> => (await get(quien, "/followup").expect(200)).body.items;

    await app.get(RecordatoriosJob).ejecutar();

    expect((await esperar(recruiter, 1))[0]).toMatchObject({ tipo: "RECORDATORIO_SEGUIMIENTO", tipoOrigen: "Rama", idOrigen: rama.id });
    expect(await seguimientos(recruiter)).toMatchObject([{ ramaId: rama.id, urgency: "critical", contacto: { rol: "postulante", email: postulante.user.email } }]);
    expect(await seguimientos(postulante)).toEqual([]);
    await post(postulante, `/followup/${rama.id}/done`).expect(404);

    expect((await post(recruiter, `/followup/${rama.id}/done`).expect(201)).body).toMatchObject({ ramaId: rama.id, estado: "resuelto" });
    expect(await seguimientos(recruiter)).toEqual([]);
  });

  it("keeps a notification from everyone but its owner", async () => {
    await alertar(postulante, ["Node.js"]);
    await post(recruiter, "/vacantes", VACANTE).expect(201);
    const [notificacion] = await esperar(postulante, 1);
    const otro = await registrar(http);

    for (const accion of ["abrir", "no-leida", "archivar"]) {
      await post(otro, `/notificaciones/${notificacion?.id}/${accion}`).expect(404);
    }

    expect(await bandeja(otro)).toHaveLength(0);
    expect((await get(postulante, "/notificaciones/no-leidas")).body).toEqual({ noLeidas: 1 });
  });

  it("emails a copy only to whoever asked for it", async () => {
    await alertar(postulante, ["Node.js"]);
    await request(http)
      .put("/preferencias-notificacion")
      .set("Authorization", `Bearer ${postulante.token}`)
      .send([{ tipo: "NUEVA_VACANTE", habilitada: true, recibirEmail: true }])
      .expect(200);
    await post(recruiter, "/vacantes", VACANTE).expect(201);
    await esperar(postulante, 1);

    const job = app.get(DespacharPendientesJob);
    await job.ejecutar();
    await job.ejecutar();

    expect(emails).toHaveLength(1);
    expect(emails[0]).toMatchObject({ destinatario: postulante.user.email, asunto: "Nueva vacante: Backend Engineer" });
  });

  it("stores the defaults at registration and refuses to turn a mandatory tipo off", async () => {
    await vi.waitFor(async () => expect(await db.select().from(preferenciasNotificacion).where(eq(preferenciasNotificacion.usuarioId, recruiter.user.id))).toHaveLength(5));
    await request(http)
      .put("/preferencias-notificacion")
      .set("Authorization", `Bearer ${recruiter.token}`)
      .send([{ tipo: "RECORDATORIO_SEGUIMIENTO", habilitada: false, recibirEmail: false }])
      .expect(400);
  });

  it("pushes the unread count over the socket, and refuses a socket without a live Sesion", async () => {
    await alertar(postulante, ["Node.js"]);
    const socket = conectar(postulante.token);
    const ajeno = conectar("falso");
    const rechazado = new Promise((resolver) => ajeno.on("disconnect", resolver));
    const aviso = new Promise((resolver) => socket.on("notificaciones:cambio", resolver));

    try {
      await new Promise<void>((resolver) => socket.on("connect", resolver));
      await rechazado;
      await post(recruiter, "/vacantes", VACANTE).expect(201);

      expect(await aviso).toEqual({ noLeidas: 1 });
    } finally {
      socket.close();
      ajeno.close();
    }
  });

  it("migration 0009 gives an existing account its groups and preferences, without duplicating them", async () => {
    const [persona] = await db.select().from(personas).where(eq(personas.usuarioId, recruiter.user.id));
    const personaId = persona?.id ?? "";
    const contar = async () => ({
      raices: (await db.select().from(personaComponentes).where(eq(personaComponentes.personaId, personaId))).length,
      preferencias: (await db.select().from(preferenciasNotificacion).where(eq(preferenciasNotificacion.usuarioId, recruiter.user.id))).length,
    });
    await vi.waitFor(async () => expect((await contar()).preferencias).toBe(5));
    const completo = await contar();
    await db.execute(sql`delete from persona_componentes where persona_id = ${personaId} and componente_id in
      ('280e7c15-7797-4d33-9af7-f1cb3e2d34d4', '836c36d9-8d6d-4f85-9240-faa266b17a4b', '155fd3a1-730e-40cc-b190-b34c6a796c00')`);
    await db.delete(preferenciasNotificacion).where(eq(preferenciasNotificacion.usuarioId, recruiter.user.id));
    expect(await contar()).toEqual({ raices: completo.raices - 3, preferencias: 0 });

    const migracion = readFileSync(resolve(__dirname, "../drizzle/0009_otorgar_publicaciones_y_notificaciones.sql"), "utf8");

    for (let vez = 0; vez < 2; vez++) {
      for (const sentencia of migracion.split("--> statement-breakpoint")) {
        await db.execute(sql.raw(sentencia));
      }

      // The file predates EVALUACION_PENDIENTE, which an account without a stored row is answered by default.
      expect(await contar()).toEqual({ ...completo, preferencias: 4 });
    }

    const preferencias = (await get(recruiter, "/preferencias-notificacion").expect(200)).body as PreferenciaNotificacion[];
    expect(preferencias).toHaveLength(5);
    expect(preferencias.find((preferencia) => preferencia.tipo === "EVALUACION_PENDIENTE")).toMatchObject({ habilitada: true, recibirEmail: false });

    const token = await login(http, recruiter.user.email, "Password#123");
    await request(http).get("/vacantes/mias").set("Authorization", `Bearer ${token}`).expect(200);
  });
});
