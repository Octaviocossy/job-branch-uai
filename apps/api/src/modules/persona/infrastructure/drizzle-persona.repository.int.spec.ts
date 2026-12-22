import type { CreatePersonaInput } from "@repo/models";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { makeTestDb, truncateAll } from "../../../../test/setup/db";
import { componentes, cvVersions, personaComponentes, personas } from "../../../database/schema/index";
import { DrizzleListaUsuarios } from "../../users/infrastructure/drizzle-lista-usuarios.repository";
import { DrizzlePersonaRepository } from "./drizzle-persona.repository";

describe("DrizzlePersonaRepository", () => {
  const { pool, db } = makeTestDb();
  const repo = new DrizzlePersonaRepository(db);
  const listaUsuarios = new DrizzleListaUsuarios(db);

  // A root any Persona can hold: `persona_componentes` references `componentes`, which `truncateAll` leaves alone.
  const RAIZ_ID = "6f1c2f0e-3a4b-4c5d-8e9f-0a1b2c3d4e5f";
  const RAICES = [RAIZ_ID];

  async function sembrarRaiz() {
    await db.insert(componentes).values({ id: RAIZ_ID, tipo: "grupo", nombre: "Raíz de prueba" }).onConflictDoNothing();
  }

  beforeAll(async () => {
    await truncateAll(db);
    await sembrarRaiz();
  });

  afterAll(async () => {
    await truncateAll(db);
    await db.delete(componentes).where(eq(componentes.id, RAIZ_ID));
    await pool.end();
  });

  beforeEach(async () => {
    await truncateAll(db);
    await sembrarRaiz();
  });

  it("persists a recruiter persona and reads it back with the discriminated shape", async () => {
    const user = await listaUsuarios.agregarUsuario({
      email: "recruiter@example.com",
      nombreCompleto: "Rita Recruiter",
      passwordHash: null,
    });
    const input: CreatePersonaInput = {
      tipo: "recruiter",
      usuarioId: user.id,
      puestoCorporativo: "HR Lead",
      perNombre: "Rita",
      perApellido: "Recruiter",
      fechaContratacion: "2026-07-13",
      linkedin: null,
    };

    const persona = await repo.create(input, RAICES);

    expect(persona.tipo).toBe("recruiter");
    expect(persona.usuarioId).toBe(user.id);
    if (persona.tipo === "recruiter") {
      expect(persona.perNombre).toBe("Rita");
      expect(persona.perApellido).toBe("Recruiter");
      expect(persona.fechaContratacion).toBe("2026-07-13");
    }

    const found = await repo.findByUsuarioId(user.id);
    expect(found).toEqual(persona);
  });

  it("persists a postulante persona and reads it back with the discriminated shape", async () => {
    const user = await listaUsuarios.agregarUsuario({
      email: "postulante@example.com",
      nombreCompleto: "Pablo Postulante",
      passwordHash: null,
    });
    const input: CreatePersonaInput = {
      tipo: "postulante",
      usuarioId: user.id,
      puestoCorporativo: null,
      habilidadesMaster: ["typescript", "react"],
    };

    const persona = await repo.create(input, RAICES);

    expect(persona.tipo).toBe("postulante");
    expect(persona.usuarioId).toBe(user.id);
    if (persona.tipo === "postulante") {
      expect(persona.habilidadesMaster).toEqual(["typescript", "react"]);
    }

    const found = await repo.findByUsuarioId(user.id);
    expect(found).toEqual(persona);
  });

  it("persists an administrador persona and reads it back without role-specific fields", async () => {
    const user = await listaUsuarios.agregarUsuario({
      email: "admin@example.com",
      nombreCompleto: "Ada Administradora",
      passwordHash: null,
    });
    const input: CreatePersonaInput = {
      tipo: "administrador",
      usuarioId: user.id,
      puestoCorporativo: null,
    };

    const persona = await repo.create(input, RAICES);

    expect(persona).toEqual({ id: persona.id, usuarioId: user.id, puestoCorporativo: null, tipo: "administrador" });

    const found = await repo.findByUsuarioId(user.id);
    expect(found).toEqual(persona);
  });

  it("hands the Persona its roots in the same call", async () => {
    const user = await listaUsuarios.agregarUsuario({ email: "roots@example.com", nombreCompleto: "Rosa Raíces", passwordHash: null });

    const persona = await repo.create({ tipo: "administrador", usuarioId: user.id, puestoCorporativo: null }, RAICES);

    const held = await db.select().from(personaComponentes).where(eq(personaComponentes.personaId, persona.id));
    expect(held).toEqual([{ personaId: persona.id, componenteId: RAIZ_ID }]);
  });

  it("leaves no Persona behind when the roots cannot be granted", async () => {
    const user = await listaUsuarios.agregarUsuario({ email: "rollback@example.com", nombreCompleto: "Rocío Rollback", passwordHash: null });
    const componenteInexistente = "00000000-0000-4000-8000-000000000000";

    await expect(repo.create({ tipo: "postulante", usuarioId: user.id, puestoCorporativo: null, habilidadesMaster: [] }, [RAIZ_ID, componenteInexistente])).rejects.toThrow();

    expect(await repo.findByUsuarioId(user.id)).toBeNull();
    expect(await db.select().from(personas)).toEqual([]);
    expect(await db.select().from(personaComponentes)).toEqual([]);
  });

  it("findByUsuarioId returns null when no persona exists for the user", async () => {
    const found = await repo.findByUsuarioId("00000000-0000-0000-0000-000000000000");

    expect(found).toBeNull();
  });

  async function crearRecruiter(email: string, nombreCompleto: string, linkedin: string | null) {
    const usuario = await listaUsuarios.agregarUsuario({ email, nombreCompleto, passwordHash: null });

    await repo.create(
      { tipo: "recruiter", usuarioId: usuario.id, puestoCorporativo: null, perNombre: nombreCompleto, perApellido: "Recruiter", fechaContratacion: "2026-07-13", linkedin },
      RAICES,
    );

    return usuario.id;
  }

  async function crearPostulante(email: string) {
    const usuario = await listaUsuarios.agregarUsuario({ email, nombreCompleto: "Ada Postulante", passwordHash: null });

    await repo.create({ tipo: "postulante", usuarioId: usuario.id, puestoCorporativo: null, habilidadesMaster: [] }, RAICES);

    return usuario.id;
  }

  it("lists every Recruiter by name, with a LinkedIn only when they set one, and no other role", async () => {
    const rita = await crearRecruiter("rita@example.com", "Rita", "https://www.linkedin.com/in/rita");
    const ana = await crearRecruiter("ana@example.com", "Ana", null);
    await crearPostulante("ada@example.com");

    await expect(repo.listarRecruiters()).resolves.toStrictEqual([
      { usuarioId: ana, nombre: "Ana", email: "ana@example.com" },
      { usuarioId: rita, nombre: "Rita", email: "rita@example.com", linkedin: "https://www.linkedin.com/in/rita" },
    ]);
  });

  it("finds a Recruiter and answers null for another role or an unknown account", async () => {
    const ana = await crearRecruiter("ana@example.com", "Ana", null);
    const ada = await crearPostulante("ada@example.com");

    await expect(repo.buscarRecruiter(ana)).resolves.toStrictEqual({ usuarioId: ana, nombre: "Ana", email: "ana@example.com" });
    await expect(repo.buscarRecruiter(ada)).resolves.toBeNull();
    await expect(repo.buscarRecruiter("00000000-0000-4000-8000-000000000000")).resolves.toBeNull();
  });

  it("sets and clears a Recruiter's LinkedIn, and writes none on another role", async () => {
    const ana = await crearRecruiter("ana@example.com", "Ana", null);
    const ada = await crearPostulante("ada@example.com");
    const linkedin = "https://www.linkedin.com/in/ana";

    await expect(repo.actualizarLinkedin(ana, linkedin)).resolves.toMatchObject({ usuarioId: ana, linkedin });
    await expect(repo.actualizarLinkedin(ana, null)).resolves.toStrictEqual({ usuarioId: ana, nombre: "Ana", email: "ana@example.com" });
    await expect(repo.actualizarLinkedin(ada, linkedin)).resolves.toBeNull();
    const [persona] = await db.select().from(personas).where(eq(personas.usuarioId, ada));
    expect(persona?.linkedin).toBeNull();
  });

  it("lists the Postulantes that have an Output Profile, ordered by name, with that profile only", async () => {
    async function crearPersona(tipo: "postulante" | "recruiter", email: string, nombreCompleto: string) {
      const usuario = await listaUsuarios.agregarUsuario({ email, nombreCompleto, passwordHash: null });
      const base = { usuarioId: usuario.id, puestoCorporativo: null };

      await repo.create(
        tipo === "postulante"
          ? { ...base, tipo, habilidadesMaster: [] }
          : { ...base, tipo, perNombre: nombreCompleto, perApellido: "Recruiter", fechaContratacion: "2026-07-13", linkedin: null },
        RAICES,
      );

      return usuario.id;
    }

    const zoe = await crearPersona("postulante", "zoe@example.com", "Zoe Zárate");
    const ana = await crearPersona("postulante", "ana@example.com", "Ana Álvarez");
    const sinPerfil = await crearPersona("postulante", "sin@example.com", "Sin Perfil");
    const recruiter = await crearPersona("recruiter", "rita@example.com", "Rita");
    await db.insert(cvVersions).values([
      { usuarioId: zoe, name: "v1 — Backend", focus: "Backend", tags: ["node"], estado: "seleccionado_salida", esPerfilSalida: true },
      { usuarioId: ana, name: "v1 — Viejo", focus: "General", tags: [], estado: "disponible" },
      { usuarioId: ana, name: "v2 — Frontend", focus: "Frontend", tags: ["react"], estado: "seleccionado_salida", esPerfilSalida: true },
      { usuarioId: sinPerfil, name: "v1", focus: "General", tags: [], estado: "disponible" },
      { usuarioId: recruiter, name: "v1", focus: "General", tags: [], estado: "seleccionado_salida", esPerfilSalida: true },
    ]);

    await expect(repo.listarPostulantesConPerfil()).resolves.toEqual([
      { usuarioId: ana, nombre: "Ana Álvarez", perfil: { nombre: "v2 — Frontend", enfoque: "Frontend", tecnologias: ["react"] } },
      { usuarioId: zoe, nombre: "Zoe Zárate", perfil: { nombre: "v1 — Backend", enfoque: "Backend", tecnologias: ["node"] } },
    ]);
  });
});
