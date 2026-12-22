import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { usuarios } from "../src/database/schema/index";
import { createTestApp } from "./setup/app";
import { crearAdministrador, DEFAULT_PASSWORD, login, registrar } from "./setup/auth";
import { makeTestDb, type TestDatabase, truncateAll } from "./setup/db";

const ADMIN = "admin@example.com";

describe("Backups (e2e)", () => {
  let app: INestApplication;
  let http: ReturnType<INestApplication["getHttpServer"]>;
  let db: TestDatabase;
  let pool: ReturnType<typeof makeTestDb>["pool"];
  let carpeta: string;
  let admin: string;

  beforeAll(async () => {
    carpeta = mkdtempSync(join(tmpdir(), "backup-e2e-"));
    // Read when the app builds its providers, so they are set before it boots.
    vi.stubEnv("BACKUP_DIR", join(carpeta, "backups"));
    vi.stubEnv("UPLOADS_DIR", join(carpeta, "uploads"));
    ({ app, http } = await createTestApp());
    ({ db, pool } = makeTestDb());
  });

  afterAll(async () => {
    await truncateAll(db);
    await app.close();
    await pool.end();
    vi.unstubAllEnvs();
    rmSync(carpeta, { recursive: true, force: true });
  });

  beforeEach(async () => {
    await truncateAll(db);
    await crearAdministrador(app, ADMIN, DEFAULT_PASSWORD);
    admin = await login(http, ADMIN, DEFAULT_PASSWORD);
  });

  const get = (ruta: string, token: string) => request(http).get(ruta).set("Authorization", `Bearer ${token}`);
  const post = (ruta: string, token: string) => request(http).post(ruta).set("Authorization", `Bearer ${token}`);

  async function crearRespaldo(): Promise<string> {
    const response = await post("/backup", admin);

    expect(response.status).toBe(201);

    return response.body.fileName;
  }

  it.each(["postulante", "recruiter"] as const)("refuses a %s on the four routes", async (role) => {
    const { token } = await registrar(http, { role });

    expect((await get("/backup", token)).status).toBe(403);
    expect((await post("/backup", token)).status).toBe(403);
    expect((await get("/backup/x.json/verify", token)).status).toBe(403);
    expect((await post("/backup/x.json/restore", token)).status).toBe(403);
  });

  it("refuses a request without a token", async () => {
    expect((await request(http).get("/backup")).status).toBe(401);
    expect((await request(http).post("/backup/x.json/restore")).status).toBe(401);
  });

  it("lets the Administrador create, list and verify a backup", async () => {
    const fileName = await crearRespaldo();

    const lista = await get("/backup", admin);
    const verificacion = await get(`/backup/${fileName}/verify`, admin);

    expect(lista.status).toBe(200);
    expect(lista.body.map((respaldo: { fileName: string }) => respaldo.fileName)).toContain(fileName);
    expect(verificacion.body).toMatchObject({ valid: true, fileName });
  });

  it("restores a backup: later Usuarios are gone and the Administrador stays signed in", async () => {
    const fileName = await crearRespaldo();
    await registrar(http, { email: "posterior@example.com" });

    const response = await post(`/backup/${fileName}/restore`, admin);

    expect(response.status).toBe(201);
    expect((await db.select().from(usuarios)).map((usuario) => usuario.email)).toEqual([ADMIN]);
    expect((await get("/auth/me", admin)).status).toBe(200);
  });

  it("answers 400 with the reason for a file that does not exist", async () => {
    const response = await post("/backup/missing.json/restore", admin);

    expect(response.status).toBe(400);
    expect(response.body.message).toContain("no existe");
  });

  it("answers a failed restore without any row value, and changes nothing", async () => {
    const fileName = await crearRespaldo();
    const ruta = join(carpeta, "backups", fileName);
    const payload = JSON.parse(readFileSync(ruta, "utf8"));
    const { passwordHash } = payload.data.usuarios[0];
    payload.data.usuarios[0].email = null;
    payload.metadata.checksumSha256 = createHash("sha256")
      .update(JSON.stringify({ data: payload.data, uploadsFiles: payload.uploadsFiles }))
      .digest("hex");
    writeFileSync(ruta, JSON.stringify(payload));
    await registrar(http, { email: "posterior@example.com" });

    const response = await post(`/backup/${fileName}/restore`, admin);

    expect(response.status).toBe(500);
    expect(response.body.message).toBe("No se pudo restaurar el respaldo. La base de datos no cambió.");
    expect(passwordHash).toBeTruthy();
    expect(response.text).not.toContain(passwordHash);
    expect(response.text).not.toContain("example.com");
    expect((await db.select().from(usuarios)).map((usuario) => usuario.email).sort()).toEqual([ADMIN, "posterior@example.com"]);
  });
});
