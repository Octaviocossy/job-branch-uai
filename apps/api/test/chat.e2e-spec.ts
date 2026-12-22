import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { INestApplication } from "@nestjs/common";
import type { AuthResponse } from "@repo/models";
import { eq } from "drizzle-orm";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { applications, cvVersions, empresas, mensajes, notificaciones, vacantes } from "../src/database/schema/index";
import { createTestApp } from "./setup/app";
import { crearAdministrador, DEFAULT_PASSWORD, login, registrar } from "./setup/auth";
import { makeTestDb, type TestDatabase, truncateAll } from "./setup/db";

const PNG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 255]);
const DIEZ_MB = 10 * 1024 * 1024;

describe("Chat (e2e)", () => {
  let app: INestApplication;
  let http: ReturnType<INestApplication["getHttpServer"]>;
  let db: TestDatabase;
  let pool: ReturnType<typeof makeTestDb>["pool"];
  let uploads: string;
  let postulante: AuthResponse;
  let recruiter: AuthResponse;
  let ajeno: AuthResponse;
  let rama: string;
  let otraRama: string;

  beforeAll(async () => {
    uploads = mkdtempSync(join(tmpdir(), "chat-e2e-"));
    // Read when the app builds its providers, so it is set before it boots.
    vi.stubEnv("UPLOADS_DIR", uploads);
    ({ app, http } = await createTestApp());
    ({ db, pool } = makeTestDb());
  });

  afterAll(async () => {
    await truncateAll(db);
    await app.close();
    await pool.end();
    vi.unstubAllEnvs();
    rmSync(uploads, { recursive: true, force: true });
  });

  async function first<T>(insert: Promise<T[]>): Promise<T> {
    const [row] = await insert;

    if (!row) {
      throw new Error("insert returned no row");
    }

    return row;
  }

  beforeEach(async () => {
    await truncateAll(db);
    rmSync(join(uploads, "chat"), { recursive: true, force: true });
    postulante = await registrar(http, { role: "postulante" });
    recruiter = await registrar(http, { role: "recruiter" });
    ajeno = await registrar(http, { role: "postulante" });

    const empresa = await first(db.insert(empresas).values({ nombre: "Empresa", industria: "Software" }).returning());
    const vacante = await first(db.insert(vacantes).values({ titulo: "Dev", descripcion: "Dev", rangoSalarial: "1-2", empresaId: empresa.id }).returning());
    const cv = await first(db.insert(cvVersions).values({ usuarioId: postulante.user.id, name: "CV", focus: "Full", estado: "disponible" }).returning());
    const crearRama = async () =>
      (
        await first(
          db
            .insert(applications)
            .values({
              usuarioId: postulante.user.id,
              // The app writes this column only when the Postulante applies to a published Vacante.
              recruiterUsuarioId: recruiter.user.id,
              vacanteId: vacante.id,
              cvVersionId: cv.id,
              status: "Enviado",
              appliedDate: "2026-12-01",
              lastUpdated: "2026-12-01",
            })
            .returning(),
        )
      ).id;

    rama = await crearRama();
    otraRama = await crearRama();
  });

  // Each message notifies the other party after its response is sent. A truncate that overlaps that insert deadlocks.
  afterEach(async () => {
    await vi.waitFor(
      async () => {
        const entregadas = await db.$count(notificaciones, eq(notificaciones.estado, "Entregada"));
        expect(entregadas).toBe(await db.$count(mensajes));
      },
      { timeout: 5000 },
    );
  });

  const get = (ruta: string, token: string) => request(http).get(ruta).set("Authorization", `Bearer ${token}`);
  const adjuntar = (ramaId: string, token: string, contenido: Buffer, nombre: string) =>
    request(http).post(`/chat/${ramaId}/messages`).set("Authorization", `Bearer ${token}`).field("contenido", `Adjunto: ${nombre}`).attach("file", contenido, nombre);

  /** Sends a file and returns the route its message links to. */
  async function enviarAdjunto(token: string): Promise<string> {
    const response = await adjuntar(rama, token, PNG, "foto.png");
    const [, ruta] = /^\[Archivo: foto\.png\]\((.+)\)$/.exec(response.body.contenido) ?? [];

    expect(response.status).toBe(201);
    expect(ruta).toMatch(new RegExp(`^/chat/${rama}/attachments/`));

    return ruta ?? "";
  }

  it("serves an attachment to both parties, whoever sent it", async () => {
    const delPostulante = await enviarAdjunto(postulante.token);
    const delRecruiter = await enviarAdjunto(recruiter.token);

    for (const { token } of [postulante, recruiter]) {
      const mensajes = await get(`/chat/${rama}/messages`, token);
      expect(mensajes.status).toBe(200);
      expect(mensajes.body).toHaveLength(2);

      for (const ruta of [delPostulante, delRecruiter]) {
        const adjunto = await get(ruta, token);
        expect(adjunto.status).toBe(200);
        expect(adjunto.headers["content-type"]).toBe("image/png");
        expect(adjunto.headers["content-disposition"]).toBe("attachment");
        expect(adjunto.body).toEqual(PNG);
      }
    }
  });

  it("hides the chat from another Postulante and stores nothing of theirs", async () => {
    const ruta = await enviarAdjunto(postulante.token);

    expect((await get(`/chat/${rama}/messages`, ajeno.token)).status).toBe(404);
    expect((await get(ruta, ajeno.token)).status).toBe(404);
    expect((await adjuntar(rama, ajeno.token, PNG, "foto.png")).status).toBe(404);
    expect(readdirSync(join(uploads, "chat", rama))).toHaveLength(1);
  });

  it("refuses the Administrador, and anyone without a token", async () => {
    const ruta = await enviarAdjunto(postulante.token);
    await crearAdministrador(app, "admin@example.com", DEFAULT_PASSWORD);
    const admin = await login(http, "admin@example.com", DEFAULT_PASSWORD);

    expect((await get(ruta, admin)).status).toBe(403);
    expect((await request(http).get(ruta)).status).toBe(401);
  });

  it("no longer serves the uploads folder", async () => {
    const ruta = await enviarAdjunto(postulante.token);
    const fileName = ruta.split("/").at(-1);

    expect((await request(http).get(`/uploads/chat/${rama}/${fileName}`)).status).toBe(404);
  });

  it("answers 404 for a path outside the folder and for a file of another Application", async () => {
    const ruta = await enviarAdjunto(postulante.token);

    expect((await get(`/chat/${rama}/attachments/..%2F..%2Fx.png`, postulante.token)).status).toBe(404);
    expect((await get(ruta.replace(rama, otraRama), postulante.token)).status).toBe(404);
  });

  it("refuses a type that is not allowed", async () => {
    const response = await adjuntar(rama, postulante.token, PNG, "virus.exe");

    expect(response.status).toBe(400);
    expect(existsSync(join(uploads, "chat", rama))).toBe(false);
  });

  it("accepts exactly 10 MB and refuses one byte more", async () => {
    expect((await adjuntar(rama, postulante.token, Buffer.alloc(DIEZ_MB), "justo.pdf")).status).toBe(201);
    expect((await adjuntar(rama, postulante.token, Buffer.alloc(DIEZ_MB + 1), "grande.pdf")).status).toBe(413);
  });
});
