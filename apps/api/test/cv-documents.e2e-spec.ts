import type { INestApplication } from "@nestjs/common";
import type { Application, AuthResponse, CvVersion, Vacante } from "@repo/models";
import { eq } from "drizzle-orm";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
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

const PDF = Buffer.from("%PDF-1.4 datos personales");
const CARTA = "Estimados: me interesa la posición.";

describe("CV documents (e2e)", () => {
  const { pool, db } = makeTestDb();
  let app: INestApplication;
  let http: Awaited<ReturnType<typeof createTestApp>>["http"];
  let recruiter: AuthResponse;
  let postulante: AuthResponse;
  let version: CvVersion;

  beforeAll(async () => {
    ({ app, http } = await createTestApp());
  });

  afterAll(async () => {
    await truncateAll(db);
    await app.close();
    await pool.end();
  });

  const get = (quien: AuthResponse, ruta: string) => request(http).get(ruta).set("Authorization", `Bearer ${quien.token}`);
  const post = (quien: AuthResponse, ruta: string, body: object = {}) => request(http).post(ruta).set("Authorization", `Bearer ${quien.token}`).send(body);
  const patch = (quien: AuthResponse, ruta: string, body: object) => request(http).patch(ruta).set("Authorization", `Bearer ${quien.token}`).send(body);
  const subir = (quien: AuthResponse, id: string, contenido: Buffer) =>
    request(http).post(`/cv-versions/${id}/file`).set("Authorization", `Bearer ${quien.token}`).attach("file", contenido, "Currículum.pdf");

  beforeEach(async () => {
    await truncateAll(db);
    recruiter = await registrar(http, { role: "recruiter" });
    postulante = await registrar(http);
    const creada = (await post(postulante, "/cv-versions", { name: "v1", focus: "Backend", cartaPresentacion: CARTA }).expect(201)).body as CvVersion;
    version = (await subir(postulante, creada.id, PDF).expect(201)).body;
  });

  const postularse = async (): Promise<Application> => {
    const vacante = (await post(recruiter, "/vacantes", VACANTE).expect(201)).body as Vacante;

    return (await post(postulante, `/vacantes/${vacante.id}/postulaciones`, { cvVersionId: version.id }).expect(201)).body;
  };

  it("keeps the name of the upload, and stores neither the file nor the letter in clear", async () => {
    expect(version).toMatchObject({ archivoNombre: "Currículum.pdf", cartaPresentacion: CARTA, estado: "disponible", tamanioBytes: PDF.length });

    const [fila] = await db.select().from(cvVersions).where(eq(cvVersions.id, version.id));

    expect(fila?.archivoCv?.includes(PDF)).toBe(false);
    expect(fila?.cartaPresentacion).not.toContain("Estimados");
  });

  it("gives the owner the bytes they uploaded, and another Postulante a 404", async () => {
    const archivo = await get(postulante, `/cv-versions/${version.id}/file`).expect(200);

    expect(archivo.headers["content-type"]).toBe("application/pdf");
    expect(archivo.headers["content-disposition"]).toBe("attachment");
    expect(archivo.body).toEqual(PDF);
    await get(await registrar(http), `/cv-versions/${version.id}/file`).expect(404);
    await get(recruiter, `/cv-versions/${version.id}/file`).expect(403);
  });

  it("gives the responsible Recruiter the file and the letter through the branch, and nobody else", async () => {
    const rama = await postularse();

    expect((await get(recruiter, `/branches/${rama.id}/cv`).expect(200)).body).toEqual(PDF);
    expect((await get(recruiter, `/branches/${rama.id}`).expect(200)).body).toMatchObject({ cvVersionId: version.id, cartaPresentacion: CARTA });
    await get(await registrar(http, { role: "recruiter" }), `/branches/${rama.id}/cv`).expect(404);
    await get(postulante, `/branches/${rama.id}/cv`).expect(403);
  });

  it("freezes the name, the letter and the file from the first Application, not the focus or the tags", async () => {
    await postularse();

    for (const cambio of [{ name: "v2" }, { cartaPresentacion: "Otra" }, { cartaPresentacion: null }]) {
      expect((await patch(postulante, `/cv-versions/${version.id}`, cambio).expect(409)).body).toMatchObject({ codigo: "CV_EN_USO" });
    }
    expect((await subir(postulante, version.id, Buffer.from("otro")).expect(409)).body).toMatchObject({ codigo: "CV_EN_USO" });
    expect((await patch(postulante, `/cv-versions/${version.id}`, { focus: "Fullstack", tags: ["node"] }).expect(200)).body).toMatchObject({
      name: "v1",
      focus: "Fullstack",
      tags: ["node"],
      cartaPresentacion: CARTA,
    });
    expect((await get(postulante, `/cv-versions/${version.id}/file`).expect(200)).body).toEqual(PDF);
  });

  it("removes the letter of an unused version, and archives and unarchives it", async () => {
    expect((await patch(postulante, `/cv-versions/${version.id}`, { cartaPresentacion: null }).expect(200)).body).toMatchObject({ cartaPresentacion: null });
    await post(postulante, `/cv-versions/${version.id}/unarchive`).expect(400);
    await post(postulante, `/cv-versions/${version.id}/archive`).expect(201);
    await patch(postulante, `/cv-versions/${version.id}`, { focus: "Frontend" }).expect(400);
    expect((await post(postulante, `/cv-versions/${version.id}/unarchive`).expect(201)).body).toMatchObject({ estado: "disponible" });
  });
});
