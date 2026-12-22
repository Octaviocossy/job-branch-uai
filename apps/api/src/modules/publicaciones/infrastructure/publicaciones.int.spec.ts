import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { makeTestDb, truncateAll } from "../../../../test/setup/db";
import { applications, cvVersions, usuarios } from "../../../database/schema/index";
import { LimiteSuscripcionesError, SuscripcionDuplicadaError } from "../domain/errors/publicaciones.errors";
import { Suscripcion } from "../domain/suscripcion";
import { type DatosVacante, Vacante } from "../domain/vacante";
import { DrizzleSuscripcionRepository } from "./drizzle-suscripcion.repository";
import { DrizzleVacanteRepository } from "./drizzle-vacante.repository";

const HOY = "2026-12-21";
const DATOS: DatosVacante = {
  titulo: "Backend",
  empresa: "Acme",
  descripcion: "API",
  tecnologias: ["Node.js", "PostgreSQL"],
  modalidad: "Remoto",
  seniority: "Senior",
  fechaVencimiento: "2099-01-01",
};

const { pool, db } = makeTestDb();
const vacantes = new DrizzleVacanteRepository(db);
const suscripciones = new DrizzleSuscripcionRepository(db);
let recruiterId: string;
let postulanteId: string;

async function crearUsuario(email: string) {
  const [usuario] = await db.insert(usuarios).values({ email, nombreCompleto: email }).returning();

  return usuario?.id ?? "";
}

async function publicar(datos: Partial<DatosVacante> = {}, ahora = new Date()) {
  const vacante = Vacante.borrador(recruiterId, { ...DATOS, ...datos });
  vacante.publicar(HOY, ahora);
  await vacantes.agregar(vacante);

  return vacante;
}

beforeEach(async () => {
  await truncateAll(db);
  recruiterId = await crearUsuario("rita@jobbranch.dev");
  postulanteId = await crearUsuario("pedro@jobbranch.dev");
});

afterAll(async () => {
  await pool.end();
});

describe("DrizzleVacanteRepository", () => {
  it("stores a draft with no company, and resolves the company by name once it has one", async () => {
    const borrador = Vacante.borrador(recruiterId, { ...DATOS, empresa: null });
    await vacantes.agregar(borrador);
    expect((await vacantes.buscarPropia(borrador.id, recruiterId))?.datos.empresaId).toBeNull();

    const primera = await publicar();
    const segunda = await publicar({ titulo: "Frontend" });
    const leer = async (id: string) => (await vacantes.buscarPropia(id, recruiterId))?.datos;

    expect(await leer(primera.id)).toMatchObject({ empresa: "Acme", tecnologias: ["Node.js", "PostgreSQL"] });
    expect((await leer(segunda.id))?.empresaId).toBe((await leer(primera.id))?.empresaId);
  });

  it("lets only one of two simultaneous changes of state through", async () => {
    const { id } = await publicar();
    const [a, b] = await Promise.all([vacantes.buscarPropia(id, recruiterId), vacantes.buscarPropia(id, recruiterId)]);
    a?.pausar();
    b?.cerrar(new Date());

    const resultados = await Promise.all([a && vacantes.guardar(a), b && vacantes.guardar(b)]);

    expect(resultados.filter(Boolean)).toHaveLength(1);
  });

  it("reads and records the expiry of a published vacancy, and leaves drafts alone", async () => {
    const vencida = Vacante.borrador(recruiterId, { ...DATOS, fechaVencimiento: "2020-01-02" });
    vencida.publicar("2020-01-01", new Date("2020-01-01T12:00:00Z"));
    await vacantes.agregar(vencida);
    await vacantes.agregar(Vacante.borrador(recruiterId, { ...DATOS, fechaVencimiento: "2020-01-02" }));

    expect((await vacantes.buscarPropia(vencida.id, recruiterId))?.estado).toBe("Vencida");
    expect(await vacantes.expirar(HOY)).toBe(1);
    expect(await vacantes.expirar(HOY)).toBe(0);
    expect((await vacantes.buscarPropia(vencida.id, recruiterId))?.estadoPersistido).toBe("Vencida");
  });

  it("does not find or discard another Recruiter's vacancy", async () => {
    const { id } = await publicar();

    expect(await vacantes.buscarPropia(id, postulanteId)).toBeNull();
    expect(await vacantes.listarPorRecruiter(postulanteId)).toEqual([]);
  });

  it("counts Applications apart from the ones still active", async () => {
    const { id } = await publicar();
    const [cv] = await db.insert(cvVersions).values({ usuarioId: postulanteId, name: "v1", focus: "General", estado: "disponible" }).returning();
    const base = { usuarioId: postulanteId, vacanteId: id, cvVersionId: cv?.id ?? "", appliedDate: HOY, lastUpdated: HOY, techStack: [] };
    await db.insert(applications).values([
      { ...base, status: "Enviado" },
      { ...base, status: "Rechazado" },
      { ...base, status: "Archivado", archived: true },
    ]);

    expect((await vacantes.listarPorRecruiter(recruiterId))[0]).toMatchObject({ ramas: 3, ramasActivas: 1 });
    expect(await vacantes.contarRamasActivas(id)).toBe(1);
  });

  it("counts published vacancies sharing a technology, narrowed by the optional criteria", async () => {
    await publicar();
    await publicar({ tecnologias: ["Go"], modalidad: "Presencial" });

    expect(await vacantes.contarPublicadas({ tecnologias: ["Node.js", "React"] }, HOY)).toBe(1);
    expect(await vacantes.contarPublicadas({ tecnologias: ["Node.js", "Go"] }, HOY)).toBe(2);
    expect(await vacantes.contarPublicadas({ tecnologias: ["Node.js", "Go"], modalidad: "Presencial" }, HOY)).toBe(1);
    expect(await vacantes.contarPublicadas({ tecnologias: [] }, HOY)).toBe(0);
  });
});

describe("DrizzleSuscripcionRepository", () => {
  const TECNOLOGIAS = ["React", "Vue", "Angular", "Java", "PHP", "Go", "Python", "Kotlin"] as const;
  const crear = (tecnologia: (typeof TECNOLOGIAS)[number]) =>
    suscripciones.modificar(postulanteId, (existentes) => Suscripcion.crear(postulanteId, { tecnologias: [tecnologia], modalidad: null, seniority: null }, existentes));

  it("keeps the limit of 5 when 8 alerts are created at once", async () => {
    const resultados = await Promise.allSettled(TECNOLOGIAS.map(crear));
    const rechazos = resultados.filter((resultado) => resultado.status === "rejected");

    expect(rechazos).toHaveLength(3);
    expect(rechazos.every(({ reason }) => reason instanceof LimiteSuscripcionesError)).toBe(true);
    expect(await suscripciones.listar(postulanteId)).toHaveLength(5);
  });

  it("keeps one of two equal alerts created at once", async () => {
    const resultados = await Promise.allSettled([crear("Go"), crear("Go")]);
    const [rechazo] = resultados.filter((resultado) => resultado.status === "rejected");

    expect(rechazo?.reason).toBeInstanceOf(SuscripcionDuplicadaError);
    expect(await suscripciones.listar(postulanteId)).toHaveLength(1);
  });

  it("matches only active alerts older than the publication, and counts each vacancy once", async () => {
    const coincide = await crear("Go");
    await crear("PHP");
    const vacante = await publicar({ tecnologias: ["Go"] });
    await suscripciones.modificar(recruiterId, (existentes) =>
      Suscripcion.crear(recruiterId, { tecnologias: ["Go"], modalidad: null, seniority: null }, existentes, new Date(Date.now() + 60_000)),
    );

    expect((await suscripciones.buscarCoincidentes(vacante)).map(({ id }) => id)).toEqual([coincide.id]);

    await suscripciones.registrarCoincidencias(vacante.id, [coincide.id]);
    await suscripciones.registrarCoincidencias(vacante.id, [coincide.id]);
    const listadas = await suscripciones.listar(postulanteId);
    expect(listadas.find(({ suscripcion }) => suscripcion.id === coincide.id)?.vacantesNotificadas).toBe(1);

    expect(await suscripciones.eliminar(coincide.id, recruiterId)).toBe(false);
    expect(await suscripciones.eliminar(coincide.id, postulanteId)).toBe(true);
  });

  it("reaches each Postulante once, however many of their alerts match", async () => {
    await crear("Go");
    await crear("PHP");

    expect(await suscripciones.contarPostulantes({ tecnologias: ["Go", "PHP"] })).toBe(1);
    expect(await suscripciones.contarPostulantes({ tecnologias: ["Kotlin"] })).toBe(0);
  });
});
