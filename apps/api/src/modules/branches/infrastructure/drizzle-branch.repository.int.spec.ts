import { randomBytes } from "node:crypto";
import type { CreateApplicationInput, CvVersionEstado } from "@repo/models";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { makeTestDb, truncateAll } from "../../../../test/setup/db";
import { applications, cvVersions, empresas, feedback as feedbackTable, hitos, personas, usuarios, vacantes } from "../../../database/schema/index";
import { Cipher } from "../../../shared/crypto/cipher";
import { hoyArgentina } from "../../../shared/time/fecha-argentina";
import type { NuevoFeedback, NuevoHito } from "../domain/branch.repository";
import { CvNoDisponibleError, DestinoDeClonInvalidoError, FeedbackExistenteError } from "../domain/errors/postulacion.errors";
import { DrizzleBranchRepository } from "./drizzle-branch.repository";

const CV_VERSION_NAME = "v1.0 — Fullstack General";

describe("DrizzleBranchRepository", () => {
  const { pool, db } = makeTestDb();
  const cipher = Cipher.fromBase64(randomBytes(32).toString("base64"));
  const repo = new DrizzleBranchRepository(db, cipher);
  let userId: string;
  let cvVersionId: string;

  beforeAll(async () => {
    await truncateAll(db);
  });

  afterAll(async () => {
    await pool.end();
  });

  beforeEach(async () => {
    await truncateAll(db);

    userId = await seedUsuario("demo@jobbranch.dev", "Demo");
    cvVersionId = await seedCv(userId, { name: CV_VERSION_NAME });
  });

  async function seedUsuario(email: string, nombreCompleto = "Other") {
    const [user] = await db.insert(usuarios).values({ email, nombreCompleto }).returning();

    if (!user) {
      throw new Error(`Failed to seed user ${email}`);
    }

    return user.id;
  }

  async function seedCv(usuarioId: string, { name = "v1", estado = "disponible" as CvVersionEstado, esPerfilSalida = false } = {}) {
    const [cv] = await db.insert(cvVersions).values({ usuarioId, name, focus: "General", estado, esPerfilSalida }).returning();

    if (!cv) {
      throw new Error(`Failed to seed the CvVersion ${name}`);
    }

    return cv.id;
  }

  async function seedPublicada(recruiterUsuarioId: string, titulo = "Backend Engineer") {
    const [empresa] = await db
      .insert(empresas)
      .values({ nombre: `Publicadora ${titulo}`, industria: "Software" })
      .returning();

    if (!empresa) {
      throw new Error("Failed to seed the empresa");
    }

    const [vacante] = await db
      .insert(vacantes)
      .values({
        titulo,
        descripcion: `Vacante de ${titulo}.`,
        tecnologiasRequeridas: ["Node.js"],
        rangoSalarial: "No especificado",
        empresaId: empresa.id,
        recruiterUsuarioId,
        estado: "Publicada",
        modalidad: "Remoto",
        seniority: "Senior",
        fechaPublicacion: new Date(),
        fechaVencimiento: "2099-01-01",
      })
      .returning();

    if (!vacante) {
      throw new Error(`Failed to seed the vacancy ${titulo}`);
    }

    return vacante.id;
  }

  function baseInput(overrides: Partial<CreateApplicationInput> = {}): CreateApplicationInput {
    return {
      company: "Acme",
      role: "Backend Engineer",
      status: "Enviado",
      cvVersionId,
      appliedDate: "2024-05-01",
      techStack: ["Node.js"],
      ...overrides,
    };
  }

  const hitoRrhh: NuevoHito = { tipo: "RRHH", date: "2024-05-05", status: "RRHH", observaciones: "Llamada" };

  const unFeedback: NuevoFeedback = {
    fechaEntrevista: "2024-05-05",
    tipoEntrevista: "Entrevista Técnica",
    scoreTecnico: 4,
    scoreCultura: 5,
    fortalezas: "Buen desempeño",
    debilidades: "Poca experiencia en la nube",
    veredicto: "Avanza",
    habilidadesFaltantes: ["AWS"],
  };

  function primerHito(timeline: { id: string }[]) {
    const id = timeline[0]?.id;

    if (!id) {
      throw new Error("Missing the first hito");
    }

    return id;
  }

  describe("external branch", () => {
    it("is created with an initial hito that mirrors the given status, and is its Postulante's to manage", async () => {
      const branch = await repo.create(userId, baseInput({ status: "RRHH" }));

      expect(branch).toMatchObject({
        company: "Acme",
        role: "Backend Engineer",
        cvVersion: CV_VERSION_NAME,
        status: "RRHH",
        postulante: { usuarioId: userId, nombre: "Demo", email: "demo@jobbranch.dev" },
        responsable: null,
        puedeGestionar: true,
      });
      expect(branch.timeline).toHaveLength(1);
      expect(branch.timeline[0]?.status).toBe("RRHH");
    });

    it("reuses the Empresa but gives each branch a Vacante externa of its own", async () => {
      await repo.create(userId, baseInput());
      await repo.create(userId, baseInput());

      const filas = await db.select().from(vacantes);

      expect(filas).toHaveLength(2);
      expect(new Set(filas.map((fila) => fila.empresaId)).size).toBe(1);
      expect(await db.select().from(empresas)).toHaveLength(1);
    });

    it.each(["borrador", "archivado"] as const)("is not created with a %s CvVersion, and nothing is written", async (estado) => {
      const inutilizable = await seedCv(userId, { estado });

      await expect(repo.create(userId, baseInput({ cvVersionId: inutilizable }))).rejects.toThrow(CvNoDisponibleError);
      expect(await db.select().from(applications)).toEqual([]);
      expect(await db.select().from(vacantes)).toEqual([]);
    });

    it("is not created with someone else's CvVersion", async () => {
      const ajena = await seedCv(await seedUsuario("other0@jobbranch.dev"));

      await expect(repo.create(userId, baseInput({ cvVersionId: ajena }))).rejects.toThrow(CvNoDisponibleError);
    });

    it("findById returns null for a stranger", async () => {
      const branch = await repo.create(userId, baseInput());

      expect(await repo.findById(branch.id, await seedUsuario("other1@jobbranch.dev"))).toBeNull();
    });

    it("findAllByUser filters by archived", async () => {
      const active = await repo.create(userId, baseInput());
      const toArchive = await repo.create(userId, baseInput({ role: "Frontend Engineer" }));
      await repo.archive(toArchive.id, userId, "Motivo");

      expect((await repo.findAllByUser(userId, { archived: false })).map((b) => b.id)).toEqual([active.id]);
      expect((await repo.findAllByUser(userId, { archived: true })).map((b) => b.id)).toEqual([toArchive.id]);
    });

    it("clones into another posting, keeping the CvVersion and leaving notes, salary, contact and hitos behind", async () => {
      const original = await repo.create(userId, baseInput({ notes: "Some notes", salary: "USD 4.000", source: "LinkedIn", recruiter: { name: "Laura" } }));
      await repo.addHito(original.id, userId, hitoRrhh);

      const result = await repo.clone(original.id, userId, { destino: "externa", company: "Globant", role: "SRE" });

      expect(result?.application).toMatchObject({
        company: "Globant",
        role: "SRE",
        cvVersion: CV_VERSION_NAME,
        techStack: ["Node.js"],
        source: "LinkedIn",
        status: "Enviado",
        responsable: null,
      });
      expect(result?.application.id).not.toBe(original.id);
      expect(result?.application.notes).toBeUndefined();
      expect(result?.application.salary).toBeUndefined();
      expect(result?.application.recruiter).toBeUndefined();
      expect(result?.application.timeline).toHaveLength(1);
      expect(result?.application.timeline[0]).toMatchObject({ tipo: "Postulación", emisor: { usuarioId: userId, nombre: "Demo" } });
      expect(result?.application.timeline[0]?.observaciones).toBeUndefined();
    });

    it("does not clone into a published vacancy", async () => {
      const original = await repo.create(userId, baseInput());
      const publicada = await seedPublicada(await seedUsuario("recruiter0@jobbranch.dev"));

      await expect(repo.clone(original.id, userId, { destino: "publicada", vacanteId: publicada })).rejects.toThrow(DestinoDeClonInvalidoError);
    });

    it("does not clone once its CvVersion is archived", async () => {
      const original = await repo.create(userId, baseInput());
      await db.update(cvVersions).set({ estado: "archivado" }).where(eq(cvVersions.id, cvVersionId));

      await expect(repo.clone(original.id, userId, { destino: "externa", company: "Globant", role: "SRE" })).rejects.toThrow(CvNoDisponibleError);
    });

    it("is archived by a flag that keeps its status, with the reason in an Archivo hito", async () => {
      const branch = await repo.create(userId, baseInput({ status: "RRHH" }));

      const archived = await repo.archive(branch.id, userId, "Acepté otra oferta");

      expect(archived?.application).toMatchObject({ archived: true, status: "RRHH", lastUpdated: hoyArgentina() });
      expect(archived?.application.timeline).toHaveLength(2);
      expect(archived?.hito).toEqual(archived?.application.timeline.at(-1));
      expect(archived?.hito).toMatchObject({
        tipo: "Archivo",
        date: hoyArgentina(),
        status: "RRHH",
        observaciones: "Acepté otra oferta",
        emisor: { usuarioId: userId, nombre: "Demo" },
      });
    });

    it("takes neither another hito nor a second archiving once archived", async () => {
      const branch = await repo.create(userId, baseInput());
      await repo.archive(branch.id, userId, "Motivo");

      await expect(repo.addHito(branch.id, userId, hitoRrhh)).resolves.toBeNull();
      await expect(repo.archive(branch.id, userId, "Otro motivo")).resolves.toBeNull();
      await expect(repo.findById(branch.id, userId)).resolves.toMatchObject({ status: "Enviado", timeline: [{ tipo: "Postulación" }, { tipo: "Archivo" }] });
    });

    it.each(["Oferta", "Rechazado"] as const)("takes no hito once the process ended in %s, even past the use case's check", async (status) => {
      const branch = await repo.create(userId, baseInput());
      await repo.addHito(branch.id, userId, { ...hitoRrhh, status });

      await expect(repo.addHito(branch.id, userId, hitoRrhh)).resolves.toBeNull();
      await expect(repo.findById(branch.id, userId)).resolves.toMatchObject({ status, timeline: [{ tipo: "Postulación" }, { status }] });
    });

    it("addHito appends exactly the created hito, with the server's date as the branch's last update", async () => {
      const branch = await repo.create(userId, baseInput());

      const result = await repo.addHito(branch.id, userId, hitoRrhh);

      expect(result?.hito).toMatchObject({ tipo: "RRHH", status: "RRHH", date: "2024-05-05", observaciones: "Llamada", emisor: { usuarioId: userId, nombre: "Demo" } });
      expect(result?.application.status).toBe("RRHH");
      expect(result?.application.lastUpdated).toBe(hoyArgentina());
      expect(result?.application.timeline).toHaveLength(2);
      expect(result?.application.timeline.at(-1)).toEqual(result?.hito);
    });

    it("orders the timeline by when each hito was recorded, not by the date its author chose", async () => {
      const branch = await repo.create(userId, baseInput());

      await repo.addHito(branch.id, userId, { ...hitoRrhh, date: "2024-06-01" });
      const result = await repo.addHito(branch.id, userId, { tipo: "Entrevista Técnica", status: "Entrevista Técnica", date: "2024-01-01" });

      expect(result?.application.timeline.map(({ tipo }) => tipo)).toEqual(["Postulación", "RRHH", "Entrevista Técnica"]);
    });

    it("addFeedback attaches feedback to a hito of the branch, which the timeline then tells and findFeedback reads back", async () => {
      const branch = await repo.create(userId, baseInput());
      const hitoId = primerHito(branch.timeline);

      const feedback = await repo.addFeedback(branch.id, hitoId, userId, unFeedback);

      expect(feedback).toEqual({ id: expect.any(String), hitoId, ...unFeedback });
      await expect(repo.findFeedback(branch.id, hitoId, userId)).resolves.toEqual(feedback);
      await expect(repo.findById(branch.id, userId)).resolves.toMatchObject({ timeline: [{ id: hitoId, tieneFeedback: true }] });
    });

    it("stores the three texts encrypted", async () => {
      const branch = await repo.create(userId, baseInput());
      const hitoId = primerHito(branch.timeline);

      await repo.addFeedback(branch.id, hitoId, userId, unFeedback);
      const [fila] = await db.select().from(feedbackTable).where(eq(feedbackTable.hitoId, hitoId));

      for (const campo of ["fortalezas", "debilidades", "veredicto"] as const) {
        expect(fila?.[campo]).not.toContain(unFeedback[campo]);
      }
      expect(fila?.habilidadesFaltantes).toEqual(["AWS"]);
    });

    it("refuses a second Feedback on one hito", async () => {
      const branch = await repo.create(userId, baseInput());
      const hitoId = primerHito(branch.timeline);
      await repo.addFeedback(branch.id, hitoId, userId, unFeedback);

      await expect(repo.addFeedback(branch.id, hitoId, userId, { ...unFeedback, veredicto: "Otro" })).rejects.toBeInstanceOf(FeedbackExistenteError);
      await expect(repo.findFeedback(branch.id, hitoId, userId)).resolves.toMatchObject({ veredicto: "Avanza" });
    });

    it("refuses every write to a stranger", async () => {
      const branch = await repo.create(userId, baseInput());
      const hitoId = primerHito(branch.timeline);
      const stranger = await seedUsuario("other2@jobbranch.dev");

      await expect(repo.clone(branch.id, stranger, { destino: "externa", company: "Globant", role: "SRE" })).resolves.toBeNull();
      await expect(repo.archive(branch.id, stranger, "Motivo")).resolves.toBeNull();
      await expect(repo.addHito(branch.id, stranger, hitoRrhh)).resolves.toBeNull();
      await expect(repo.addFeedback(branch.id, hitoId, stranger, unFeedback)).resolves.toBeNull();
    });
  });

  describe("published branch", () => {
    let recruiterId: string;
    let ramaId: string;
    let hitoId: string;

    beforeEach(async () => {
      recruiterId = await seedUsuario("recruiter@jobbranch.dev", "Rita Recruiter");
      const branch = await repo.crearDesdeVacante(userId, await seedPublicada(recruiterId), cvVersionId);
      ramaId = branch.id;
      hitoId = primerHito(branch.timeline);
    });

    it("shows each party the other's account", async () => {
      const comoPostulante = await repo.findById(ramaId, userId);
      const comoRecruiter = await repo.findById(ramaId, recruiterId);

      expect(comoPostulante).toMatchObject({ responsable: { usuarioId: recruiterId, nombre: "Rita Recruiter", email: "recruiter@jobbranch.dev" }, puedeGestionar: false });
      expect(comoPostulante?.recruiter).toBeUndefined();
      expect(comoRecruiter).toMatchObject({ postulante: { usuarioId: userId, nombre: "Demo", email: "demo@jobbranch.dev" }, puedeGestionar: true });
    });

    it("lets its Postulante read it but not write on it", async () => {
      const otra = await seedPublicada(recruiterId, "SRE");

      await expect(repo.archive(ramaId, userId, "Motivo")).resolves.toBeNull();
      await expect(repo.addHito(ramaId, userId, hitoRrhh)).resolves.toBeNull();
      await expect(repo.addFeedback(ramaId, hitoId, userId, unFeedback)).resolves.toBeNull();
      await expect(repo.clone(ramaId, userId, { destino: "publicada", vacanteId: otra })).resolves.toBeNull();
      await expect(repo.findById(ramaId, userId)).resolves.toMatchObject({ id: ramaId, status: "Enviado", archived: false });
    });

    it("never tells its Postulante the Recruiter's Feedback, nor that there is one", async () => {
      await repo.addFeedback(ramaId, hitoId, recruiterId, unFeedback);

      await expect(repo.findFeedback(ramaId, hitoId, userId)).resolves.toBeNull();
      await expect(repo.findFeedback(ramaId, hitoId, recruiterId)).resolves.toMatchObject({ hitoId, veredicto: "Avanza" });
      await expect(repo.findById(ramaId, userId)).resolves.toMatchObject({ timeline: [{ tieneFeedback: false }, { tieneFeedback: false }] });
      await expect(repo.findById(ramaId, recruiterId)).resolves.toMatchObject({ timeline: [{ tieneFeedback: true }, { tieneFeedback: false }] });

      const [enLaLista] = await repo.findAllByUser(userId);
      expect(enLaLista?.timeline.map(({ tieneFeedback }) => tieneFeedback)).toEqual([false, false]);
    });

    it("lets the responsible Recruiter add a hito and its feedback, and archive", async () => {
      await expect(repo.addHito(ramaId, recruiterId, hitoRrhh)).resolves.toMatchObject({ application: { status: "RRHH" } });
      await expect(repo.addFeedback(ramaId, hitoId, recruiterId, unFeedback)).resolves.toMatchObject({ hitoId });
      await expect(repo.archive(ramaId, recruiterId, "Motivo")).resolves.toMatchObject({ application: { status: "RRHH", archived: true } });
    });

    it("writes no Feedback once the branch is archived", async () => {
      await repo.archive(ramaId, recruiterId, "Motivo");

      await expect(repo.addFeedback(ramaId, hitoId, recruiterId, unFeedback)).resolves.toBeNull();
    });

    it("keeps no copy of the publisher's name on the branch", async () => {
      const [fila] = await db.select().from(applications).where(eq(applications.id, ramaId));

      expect(fila).toMatchObject({ recruiterUsuarioId: recruiterId, recruiterName: null });
    });

    it("records the application and the assignment as two hitos, in that order", async () => {
      const branch = await repo.findById(ramaId, userId);

      expect(branch?.timeline.map(({ tipo, status, emisor }) => [tipo, status, emisor])).toEqual([
        ["Postulación", "Enviado", { usuarioId: userId, nombre: "Demo" }],
        ["Asignación de responsable", "Enviado", { usuarioId: null, nombre: "SYSTEM" }],
      ]);
      expect(branch?.timeline[1]?.observaciones).toBe("Responsable: Rita Recruiter, quien publicó la vacante.");
    });

    it("keeps the Recruiter's texts from the Postulante, on the timeline and on the list", async () => {
      await repo.addHito(ramaId, recruiterId, { ...hitoRrhh, observaciones: "No convenció" });
      await repo.archive(ramaId, recruiterId, "Búsqueda cancelada");

      const comoPostulante = await repo.findById(ramaId, userId);
      const comoRecruiter = await repo.findById(ramaId, recruiterId);
      const [enLaLista] = await repo.findAllByUser(userId);

      expect(comoRecruiter?.timeline.map(({ observaciones }) => observaciones)).toEqual([undefined, expect.any(String), "No convenció", "Búsqueda cancelada"]);
      // The stage, the date and the author stay; only who became responsible is told in words.
      expect(comoPostulante?.timeline.map(({ tipo, observaciones }) => [tipo, observaciones])).toEqual([
        ["Postulación", undefined],
        ["Asignación de responsable", "Responsable: Rita Recruiter, quien publicó la vacante."],
        ["RRHH", undefined],
        ["Archivo", undefined],
      ]);
      expect(comoPostulante?.timeline.at(-1)?.emisor).toEqual({ usuarioId: recruiterId, nombre: "Rita Recruiter" });
      expect(JSON.stringify(enLaLista)).not.toContain("No convenció");
      expect(JSON.stringify(enLaLista)).not.toContain("Búsqueda cancelada");
    });

    it("keeps the Postulante's texts from the Recruiter", async () => {
      // A Postulante writes no hito on a published branch (invariant 26), so this one goes in by hand.
      await db.insert(hitos).values({ ramaId, tipo: "RRHH", date: "2024-05-05", status: "RRHH", observaciones: "Me fue mal", autorId: userId });

      expect((await repo.findById(ramaId, userId))?.timeline.at(-1)?.observaciones).toBe("Me fue mal");
      expect((await repo.findById(ramaId, recruiterId))?.timeline.at(-1)?.observaciones).toBeUndefined();
    });

    it("clones into another of the Recruiter's vacancies with the same Postulante and CvVersion", async () => {
      const otra = await seedPublicada(recruiterId, "SRE");

      const result = await repo.clone(ramaId, recruiterId, { destino: "publicada", vacanteId: otra });

      expect(result).toMatchObject({ usuarioId: userId, recruiterUsuarioId: recruiterId });
      expect(result?.application).toMatchObject({ role: "SRE", cvVersion: CV_VERSION_NAME, status: "Enviado", source: "JobBranch" });
      expect(result?.application.id).not.toBe(ramaId);
      expect(result?.application.timeline.map(({ tipo }) => tipo)).toEqual(["Postulación", "Asignación de responsable"]);
      expect(result?.hito).toEqual(result?.application.timeline[0]);
    });

    it("does not clone into a typed posting, nor into the vacancy it is already active on", async () => {
      const actual = (await repo.findById(ramaId, recruiterId))?.vacanteId ?? "";

      await expect(repo.clone(ramaId, recruiterId, { destino: "externa", company: "Globant", role: "SRE" })).rejects.toThrow(DestinoDeClonInvalidoError);
      await expect(repo.clone(ramaId, recruiterId, { destino: "publicada", vacanteId: actual })).rejects.toMatchObject({ codigo: "YA_POSTULADO" });
    });

    it("does not clone into another Recruiter's vacancy", async () => {
      const ajena = await seedPublicada(await seedUsuario("recruiter2@jobbranch.dev"), "SRE");

      await expect(repo.clone(ramaId, recruiterId, { destino: "publicada", vacanteId: ajena })).rejects.toMatchObject({ codigo: "VACANTE_NO_ENCONTRADA" });
    });
  });

  describe("the CV sent on a branch", () => {
    const CARTA = "Estimados: me postulo.";
    let recruiterId: string;
    let ramaId: string;

    beforeEach(async () => {
      recruiterId = await seedUsuario("recruiter@jobbranch.dev", "Rita Recruiter");
      await db
        .update(cvVersions)
        .set({ cartaPresentacion: cipher.encryptText(CARTA) })
        .where(eq(cvVersions.id, cvVersionId));
      ramaId = (await repo.crearDesdeVacante(userId, await seedPublicada(recruiterId), cvVersionId)).id;
    });

    it("gives both parties the version and its letter, decrypted, on the branch alone", async () => {
      await expect(repo.findById(ramaId, userId)).resolves.toMatchObject({ cvVersionId, cartaPresentacion: CARTA });
      await expect(repo.findById(ramaId, recruiterId)).resolves.toMatchObject({ cvVersionId, cartaPresentacion: CARTA });

      const [enLaLista] = await repo.findAllByUser(recruiterId);
      expect(enLaLista?.cvVersionId).toBe(cvVersionId);
      expect(enLaLista?.cartaPresentacion).toBeUndefined();
    });

    it("names the file to open only to the responsible Recruiter", async () => {
      await expect(repo.buscarCvDeRama(ramaId, recruiterId)).resolves.toEqual({ cvVersionId, postulanteId: userId });
      await expect(repo.buscarCvDeRama(ramaId, userId)).resolves.toBeNull();
      await expect(repo.buscarCvDeRama(ramaId, await seedUsuario("recruiter2@jobbranch.dev"))).resolves.toBeNull();
    });
  });

  describe("agregarCandidato", () => {
    let recruiterId: string;
    let vacanteId: string;

    beforeEach(async () => {
      recruiterId = await seedUsuario("recruiter@jobbranch.dev", "Rita Recruiter");
      vacanteId = await seedPublicada(recruiterId);
    });

    const conPerfilDeSalida = () => seedCv(userId, { name: "Perfil de salida", estado: "seleccionado_salida", esPerfilSalida: true });

    it("opens a branch with the Postulante's Output Profile", async () => {
      await conPerfilDeSalida();

      const result = await repo.agregarCandidato(recruiterId, vacanteId, userId);

      expect(result).toMatchObject({ usuarioId: userId, recruiterUsuarioId: recruiterId });
      expect(result.application).toMatchObject({ cvVersion: "Perfil de salida", status: "Enviado", puedeGestionar: true });
      expect(result.application.timeline.map(({ tipo }) => tipo)).toEqual(["Postulación", "Asignación de responsable"]);
      expect(result.hito).toEqual(result.application.timeline[0]);
      expect(result.hito.emisor).toEqual({ usuarioId: recruiterId, nombre: "Rita Recruiter" });
    });

    it("refuses a Postulante without an Output Profile", async () => {
      await expect(repo.agregarCandidato(recruiterId, vacanteId, userId)).rejects.toMatchObject({ codigo: "SIN_PERFIL_SALIDA" });
    });

    it("refuses the same Postulante twice", async () => {
      await conPerfilDeSalida();
      await repo.agregarCandidato(recruiterId, vacanteId, userId);

      await expect(repo.agregarCandidato(recruiterId, vacanteId, userId)).rejects.toMatchObject({ codigo: "YA_POSTULADO" });
    });

    it("answers for another Recruiter's vacancy as if it did not exist, even with an application on it", async () => {
      await conPerfilDeSalida();
      await repo.agregarCandidato(recruiterId, vacanteId, userId);
      const intruder = await seedUsuario("recruiter2@jobbranch.dev");

      await expect(repo.agregarCandidato(intruder, vacanteId, userId)).rejects.toMatchObject({ codigo: "VACANTE_NO_ENCONTRADA" });
    });
  });

  describe("the Administrador", () => {
    let anaId: string;
    let brunoId: string;
    let adminId: string;
    let vacanteId: string;
    let ramaId: string;

    const asignacion: NuevoHito = { tipo: "Asignación de responsable", date: "2026-12-22", status: "Enviado", observaciones: "De Ana Ruiz a Bruno Sosa" };
    const reactivacion: NuevoHito = { tipo: "Reactivación", date: "2026-12-22", status: "RRHH" };

    beforeEach(async () => {
      anaId = await seedUsuario("ana@jobbranch.dev", "Ana Ruiz");
      brunoId = await seedUsuario("bruno@jobbranch.dev", "Bruno Sosa");
      adminId = await seedUsuario("admin@jobbranch.dev", "Alma Admin");
      vacanteId = await seedPublicada(anaId);
      ramaId = (await repo.crearDesdeVacante(userId, vacanteId, cvVersionId)).id;
    });

    it("reads every branch of both kinds, archived included, with the Recruiter's LinkedIn and no private data", async () => {
      await db.insert(personas).values({ usuarioId: anaId, tipo: "recruiter", linkedin: "https://www.linkedin.com/in/ana" });
      const externa = await repo.create(userId, baseInput({ notes: "Solo mía" }));
      await repo.archive(externa.id, userId, "Motivo");

      const todas = await repo.listarTodas();

      expect(todas.map(({ id, archived }) => [id, archived]).sort()).toEqual(
        [
          [ramaId, false],
          [externa.id, true],
        ].sort(),
      );
      expect(await repo.buscarResumen(ramaId)).toEqual({
        id: ramaId,
        company: "Publicadora Backend Engineer",
        role: "Backend Engineer",
        status: "Enviado",
        appliedDate: hoyArgentina(),
        lastUpdated: hoyArgentina(),
        postulante: { usuarioId: userId, nombre: "Demo", email: "demo@jobbranch.dev" },
        responsable: { usuarioId: anaId, nombre: "Ana Ruiz", email: "ana@jobbranch.dev", linkedin: "https://www.linkedin.com/in/ana" },
        archived: false,
      });
      expect(await repo.buscarResumen(externa.id)).toMatchObject({ responsable: null });
      expect(JSON.stringify(todas)).not.toContain("Solo mía");
    });

    it("hands the branch to the new Recruiter, and the previous one loses it", async () => {
      const hito = await repo.reasignar(ramaId, { anteriorId: anaId, recruiterId: brunoId }, adminId, asignacion);

      expect(hito).toMatchObject({ tipo: "Asignación de responsable", emisor: { usuarioId: adminId, nombre: "Alma Admin" } });
      await expect(repo.findById(ramaId, brunoId)).resolves.toMatchObject({ puedeGestionar: true, responsable: { usuarioId: brunoId } });
      await expect(repo.findById(ramaId, anaId)).resolves.toBeNull();

      const comoPostulante = await repo.findById(ramaId, userId);
      expect(comoPostulante?.timeline.at(-1)?.observaciones).toBe("De Ana Ruiz a Bruno Sosa");
      expect(comoPostulante?.timeline.map(({ tipo }) => tipo)).toEqual(["Postulación", "Asignación de responsable", "Asignación de responsable"]);

      // The Recruiter's account is what a published branch shows: no name is copied onto it.
      const [fila] = await db.select().from(applications).where(eq(applications.id, ramaId));
      expect(fila?.recruiterName).toBeNull();
    });

    it("writes nothing when the Recruiter it replaces is no longer the responsible one", async () => {
      await repo.reasignar(ramaId, { anteriorId: anaId, recruiterId: brunoId }, adminId, asignacion);

      await expect(repo.reasignar(ramaId, { anteriorId: anaId, recruiterId: anaId }, adminId, asignacion)).resolves.toBeNull();
      await expect(repo.findById(ramaId, brunoId)).resolves.toMatchObject({ responsable: { usuarioId: brunoId } });
    });

    it("does not reassign an external branch, nor an archived one", async () => {
      const externa = await repo.create(userId, baseInput());
      await repo.archive(ramaId, anaId, "Motivo");

      await expect(repo.reasignar(externa.id, { anteriorId: anaId, recruiterId: brunoId }, adminId, asignacion)).resolves.toBeNull();
      await expect(repo.reasignar(ramaId, { anteriorId: anaId, recruiterId: brunoId }, adminId, asignacion)).resolves.toBeNull();
    });

    it("reactivates with the status and history it had, even on a closed vacancy", async () => {
      await repo.addHito(ramaId, anaId, hitoRrhh);
      await repo.archive(ramaId, anaId, "Motivo");
      await db.update(vacantes).set({ estado: "Cerrada" }).where(eq(vacantes.id, vacanteId));

      const hito = await repo.reactivar(ramaId, adminId, reactivacion);

      expect(hito).toMatchObject({ tipo: "Reactivación", status: "RRHH", emisor: { usuarioId: adminId, nombre: "Alma Admin" } });
      const rama = await repo.findById(ramaId, userId);
      expect(rama).toMatchObject({ archived: false, status: "RRHH" });
      expect(rama?.timeline.map(({ tipo }) => tipo)).toEqual(["Postulación", "Asignación de responsable", "RRHH", "Archivo", "Reactivación"]);
    });

    it("does not reactivate what is not archived", async () => {
      await expect(repo.reactivar(ramaId, adminId, reactivacion)).resolves.toBeNull();
    });

    it("refuses to reactivate beside another active branch on the same vacancy, and leaves no Hito", async () => {
      await repo.archive(ramaId, anaId, "Motivo");
      const nueva = await repo.crearDesdeVacante(userId, vacanteId, cvVersionId);

      await expect(repo.reactivar(ramaId, adminId, reactivacion)).rejects.toMatchObject({ codigo: "YA_POSTULADO", detalle: { ramaId: nueva.id } });

      const vieja = await repo.findById(ramaId, userId);
      expect(vieja?.archived).toBe(true);
      expect(vieja?.timeline.at(-1)?.tipo).toBe("Archivo");
    });
  });
});
