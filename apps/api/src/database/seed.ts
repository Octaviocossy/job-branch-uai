import "dotenv/config";
import { type ApplicationStatus, TERMINAL_STATUSES } from "@repo/models";
import bcrypt from "bcrypt";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { insertarPersonaConRaices } from "../modules/persona/infrastructure/drizzle-persona.repository";
import { crearFactories } from "../modules/security/application/factories/matriz-permisos.factory";
import { SincronizarMatrizUseCase } from "../modules/security/application/use-cases/sincronizar-matriz.use-case";
import { DrizzleComponentePermisoRepository } from "../modules/security/infrastructure/drizzle-componente-permiso.repository";
import { AppLogger } from "../shared/logger/app.logger";
import { hoyArgentina } from "../shared/time/fecha-argentina";
import * as schema from "./schema/index";

const DEMO_EMAIL = "demo@jobbranch.dev";
const DEMO_RECRUITER_EMAIL = "recruiter@jobbranch.dev";
/** Has no vacancy: someone for the Administrador to reassign a branch to. */
const DEMO_SECOND_RECRUITER_EMAIL = "recruiter2@jobbranch.dev";
const DEMO_CANDIDATE_EMAIL = "demo2@jobbranch.dev";
const DEMO_PASSWORD = "JobBranch#2024";

type Db = ReturnType<typeof drizzle<typeof schema>>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Executor = Db | Tx;

const FOLLOWUP_DUE_DAYS = 7;
const FOLLOWUP_DAYS_INACTIVE = 7;

function addDays(dateStr: string, days: number): string {
  const date = new Date(`${dateStr}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** A seeded hito was recorded on its own date, one minute per position so that two of one day keep their order. */
function registradoEl(date: string, posicion: number): Date {
  return new Date(Date.parse(`${date}T12:00:00Z`) + posicion * 60_000);
}

const FEEDBACK_BY_COMPANY: Record<
  string,
  {
    hitoStatus: string;
    fechaEntrevista: string;
    tipoEntrevista: "tecnica" | "cultural";
    scoreTecnico: number;
    scoreCultura: number;
    comentarios: string;
    habilidadesFaltantes: string[];
  }
> = {
  "Mercado Libre": {
    hitoStatus: "Entrevista Técnica",
    fechaEntrevista: "2024-05-04",
    tipoEntrevista: "tecnica",
    scoreTecnico: 8,
    scoreCultura: 7,
    comentarios: "Buen manejo de React y TypeScript; resolvió con solidez los problemas de whiteboard.",
    habilidadesFaltantes: ["AWS avanzado"],
  },
  "Santander Tech": {
    hitoStatus: "Entrevista Técnica",
    fechaEntrevista: "2024-04-02",
    tipoEntrevista: "tecnica",
    scoreTecnico: 9,
    scoreCultura: 9,
    comentarios: "Entrevista técnica sólida; buen liderazgo demostrado en preguntas de arquitectura.",
    habilidadesFaltantes: [],
  },
  Ualá: {
    hitoStatus: "Entrevista Técnica",
    fechaEntrevista: "2024-05-08",
    tipoEntrevista: "tecnica",
    scoreTecnico: 7,
    scoreCultura: 8,
    comentarios: "Buen dominio de React; se sugiere reforzar microservicios y Kotlin en el backend.",
    habilidadesFaltantes: ["Kotlin", "Microservicios"],
  },
};

interface CvVersionDemo {
  name: string;
  focus: string;
  tags: readonly string[];
  estado: string;
  esPerfilSalida: boolean;
  tamanioBytes: number;
}

/** The second demo Postulante's only version: someone for the demo Recruiter to add to a vacancy. */
const CV_CANDIDATA: CvVersionDemo = {
  name: "v1.0 — Backend",
  focus: "Backend",
  tags: ["node", "postgresql"],
  estado: "seleccionado_salida",
  esPerfilSalida: true,
  tamanioBytes: 251_904,
};

const CV_VERSIONS = [
  { name: "v1.0 — Fullstack General", focus: "General", tags: ["fullstack", "general"], estado: "disponible", esPerfilSalida: false, tamanioBytes: 245_760 },
  { name: "v2.0 — Frontend Focused", focus: "Frontend", tags: ["frontend"], estado: "disponible", esPerfilSalida: false, tamanioBytes: 268_120 },
  { name: "v2.1 — React + TypeScript", focus: "Frontend", tags: ["frontend", "react", "typescript"], estado: "seleccionado_salida", esPerfilSalida: true, tamanioBytes: 271_360 },
  { name: "v3.0 — Senior + Leadership", focus: "Senior", tags: ["senior", "leadership"], estado: "disponible", esPerfilSalida: false, tamanioBytes: 289_920 },
] as const;

const APPLICATIONS = [
  {
    company: "Mercado Libre",
    role: "Senior Frontend Engineer",
    status: "Entrevista Técnica",
    cvVersion: "v2.1 — React + TypeScript",
    appliedDate: "2024-04-28",
    lastUpdated: "2024-05-04",
    recruiter: { name: "Laura García", linkedin: "linkedin.com/in/lauragarcia", email: "l.garcia@meli.com" },
    techStack: ["React", "TypeScript", "Node.js", "AWS"],
    notes: "Pasé el primer filtro de RRHH. Esperando link de technical assessment.",
    salary: "USD 4.000–5.500",
    location: "Buenos Aires (Híbrido)",
    source: "LinkedIn",
    timeline: [
      { date: "2024-04-28", tipo: "Postulación", status: "Enviado", observaciones: "Aplicación enviada vía LinkedIn" },
      { date: "2024-05-02", tipo: "RRHH", status: "RRHH", observaciones: "Llamada con Laura García - 30 min", daysInStage: 4 },
      { date: "2024-05-04", tipo: "Entrevista Técnica", status: "Entrevista Técnica", observaciones: "Technical assessment enviado", daysInStage: 2 },
    ],
  },
  {
    company: "Globant",
    role: "React Developer",
    status: "RRHH",
    cvVersion: "v2.0 — Frontend Focused",
    appliedDate: "2024-04-25",
    lastUpdated: "2024-05-01",
    recruiter: { name: "Martín Suárez", email: "m.suarez@globant.com" },
    techStack: ["React", "JavaScript", "GraphQL", "Docker"],
    salary: "USD 3.000–4.000",
    location: "Remoto",
    source: "Referido",
    timeline: [
      { date: "2024-04-25", tipo: "Postulación", status: "Enviado", observaciones: "Referido por ex-colega" },
      { date: "2024-05-01", tipo: "RRHH", status: "RRHH", observaciones: "Email de coordinación recibido", daysInStage: 6 },
    ],
  },
  {
    company: "Despegar",
    role: "Full Stack Developer",
    status: "Rechazado",
    cvVersion: "v1.0 — Fullstack General",
    appliedDate: "2024-04-10",
    lastUpdated: "2024-04-22",
    recruiter: { name: "Sofía Rodríguez" },
    techStack: ["React", "Java", "Spring Boot", "Kubernetes"],
    notes: "Feedback: falta experiencia en Java/Spring. Priorizar backend en próximas versiones.",
    location: "Buenos Aires",
    source: "Portal Corporativo",
    timeline: [
      { date: "2024-04-10", tipo: "Postulación", status: "Enviado" },
      { date: "2024-04-14", tipo: "RRHH", status: "RRHH", daysInStage: 4 },
      { date: "2024-04-18", tipo: "Entrevista Técnica", status: "Entrevista Técnica", observaciones: "Live coding en Java — dificultades", daysInStage: 4 },
      { date: "2024-04-22", tipo: "Candidato Rechazado", status: "Rechazado", observaciones: "Feedback: experiencia Java insuficiente", daysInStage: 4 },
    ],
  },
  {
    company: "Santander Tech",
    role: "Frontend Lead",
    status: "Oferta",
    cvVersion: "v3.0 — Senior + Leadership",
    appliedDate: "2024-03-20",
    lastUpdated: "2024-05-05",
    recruiter: { name: "Carolina Vega", linkedin: "linkedin.com/in/carolinavega", email: "c.vega@santander.com" },
    techStack: ["React", "TypeScript", "Angular", "Jenkins"],
    notes: "Oferta recibida. Evaluando contra otras opciones.",
    salary: "USD 5.000–6.500",
    location: "Buenos Aires (On-site)",
    source: "LinkedIn",
    timeline: [
      { date: "2024-03-20", tipo: "Postulación", status: "Enviado" },
      { date: "2024-03-25", tipo: "RRHH", status: "RRHH", daysInStage: 5 },
      { date: "2024-04-02", tipo: "Entrevista Técnica", status: "Entrevista Técnica", daysInStage: 8 },
      { date: "2024-04-10", tipo: "RRHH", status: "RRHH", observaciones: "Segunda entrevista — cultura organizacional", daysInStage: 8 },
      { date: "2024-05-05", tipo: "Oferta", status: "Oferta", observaciones: "Oferta formal recibida por email", daysInStage: 25 },
    ],
  },
  {
    company: "Auth0 / Okta",
    role: "Software Engineer II",
    status: "Enviado",
    cvVersion: "v2.1 — React + TypeScript",
    appliedDate: "2024-05-06",
    lastUpdated: "2024-05-06",
    techStack: ["React", "TypeScript", "Go", "Terraform"],
    salary: "USD 5.500–7.000",
    location: "Remoto LATAM",
    source: "LinkedIn",
    timeline: [{ date: "2024-05-06", tipo: "Postulación", status: "Enviado", observaciones: "Aplicación enviada. Follow-up programado." }],
  },
  {
    company: "Naranja X",
    role: "React Developer",
    status: "RRHH",
    cvVersion: "v1.0 — Fullstack General",
    appliedDate: "2024-02-15",
    lastUpdated: "2024-03-01",
    techStack: ["React", "Redux", "Node.js"],
    notes: "Proceso cancelado por la empresa.",
    location: "Córdoba",
    source: "Indeed",
    archived: true,
    timeline: [
      { date: "2024-02-15", tipo: "Postulación", status: "Enviado" },
      { date: "2024-02-20", tipo: "RRHH", status: "RRHH", daysInStage: 5 },
      { date: "2024-03-01", tipo: "Archivo", status: "RRHH", observaciones: "Proceso cancelado por freeze de hiring", daysInStage: 9 },
    ],
  },
  {
    company: "Ualá",
    role: "Senior React Engineer",
    status: "Entrevista Técnica",
    cvVersion: "v2.0 — Frontend Focused",
    appliedDate: "2024-05-01",
    lastUpdated: "2024-05-08",
    recruiter: { name: "Diego Morales", email: "d.morales@uala.ar" },
    techStack: ["React", "TypeScript", "Kotlin", "Microservices"],
    salary: "USD 4.500–5.500",
    location: "Buenos Aires (Híbrido)",
    source: "LinkedIn",
    timeline: [
      { date: "2024-05-01", tipo: "Postulación", status: "Enviado" },
      { date: "2024-05-05", tipo: "RRHH", status: "RRHH", daysInStage: 4 },
      { date: "2024-05-08", tipo: "Entrevista Técnica", status: "Entrevista Técnica", observaciones: "System design interview - next week", daysInStage: 3 },
    ],
  },
  {
    company: "Bitso",
    role: "Frontend Engineer",
    status: "Rechazado",
    cvVersion: "v2.0 — Frontend Focused",
    appliedDate: "2024-04-01",
    lastUpdated: "2024-04-15",
    techStack: ["React", "TypeScript", "Web3", "GraphQL"],
    notes: "Feedback: falta experiencia en Web3 / blockchain.",
    location: "Remoto",
    source: "AngelList",
    timeline: [
      { date: "2024-04-01", tipo: "Postulación", status: "Enviado" },
      { date: "2024-04-07", tipo: "Entrevista Técnica", status: "Entrevista Técnica", daysInStage: 6 },
      { date: "2024-04-15", tipo: "Candidato Rechazado", status: "Rechazado", observaciones: "Feedback: Web3 experience required", daysInStage: 8 },
    ],
  },
] as const;

async function seedDemoUser(db: Executor, email: string, nombreCompleto: string) {
  const [existing] = await db.select().from(schema.usuarios).where(eq(schema.usuarios.email, email));

  if (existing) {
    return existing;
  }

  const [created] = await db
    .insert(schema.usuarios)
    .values({
      email,
      nombreCompleto,
      passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
    })
    .returning();

  if (!created) {
    throw new Error("Failed to seed the demo user");
  }

  return created;
}

type PersonaDemo = { tipo: "postulante" } | { tipo: "recruiter"; perApellido: string; linkedin: string | null };

async function seedDemoPersona(db: Executor, demo: PersonaDemo, usuarioId: string, raices: readonly string[]) {
  const [existing] = await db.select().from(schema.personas).where(eq(schema.personas.usuarioId, usuarioId));

  if (existing) {
    return existing;
  }

  return insertarPersonaConRaices(
    db,
    demo.tipo === "postulante"
      ? { tipo: demo.tipo, usuarioId, puestoCorporativo: null, habilidadesMaster: [] }
      : { ...demo, usuarioId, puestoCorporativo: null, perNombre: "Demo", fechaContratacion: hoyArgentina() },
    raices,
  );
}

/** The only way an Administrador comes to exist (invariant 2): from the environment, with no default password. */
async function seedAdministrador(db: Executor, raices: readonly string[]): Promise<void> {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    console.log("ADMIN_EMAIL/ADMIN_PASSWORD not set — no Administrador seeded");
    return;
  }

  const [existing] = await db.select().from(schema.usuarios).where(eq(schema.usuarios.email, email));

  if (existing) {
    console.log(`Usuario ${email} already exists — no Administrador seeded`);
    return;
  }

  const [usuario] = await db
    .insert(schema.usuarios)
    .values({
      email,
      nombreCompleto: process.env.ADMIN_NOMBRE_COMPLETO || "Administrador",
      passwordHash: await bcrypt.hash(password, 10),
    })
    .returning();

  if (!usuario) {
    throw new Error("Failed to seed the Administrador");
  }

  await insertarPersonaConRaices(db, { tipo: "administrador", usuarioId: usuario.id, puestoCorporativo: null }, raices);
  console.log(`Seeded Administrador ${email}`);
}

async function seedCvVersions(db: Executor, usuarioId: string, versiones: readonly CvVersionDemo[]) {
  const cvVersionsByName = new Map<string, string>();

  for (const cv of versiones) {
    const [row] = await db
      .insert(schema.cvVersions)
      .values({
        usuarioId,
        name: cv.name,
        focus: cv.focus,
        tags: [...cv.tags],
        esPerfilSalida: cv.esPerfilSalida,
        estado: cv.estado,
        tamanioBytes: cv.tamanioBytes,
      })
      .returning();

    if (!row) {
      throw new Error(`Failed to seed cv version ${cv.name}`);
    }

    cvVersionsByName.set(cv.name, row.id);
  }

  return cvVersionsByName;
}

async function seedApplications(db: Executor, usuarioId: string, cvVersionsByName: Map<string, string>) {
  let recordatorioCount = 0;
  let feedbackCount = 0;

  for (const application of APPLICATIONS) {
    const [empresa] = await db.insert(schema.empresas).values({ nombre: application.company, industria: "Tecnología" }).returning();

    if (!empresa) {
      throw new Error(`Failed to seed empresa for ${application.company}`);
    }

    const [vacante] = await db
      .insert(schema.vacantes)
      .values({
        titulo: application.role,
        descripcion: `Vacante de ${application.role} en ${application.company}.`,
        tecnologiasRequeridas: [...application.techStack],
        rangoSalarial: "salary" in application ? application.salary : "No especificado",
        empresaId: empresa.id,
      })
      .returning();

    if (!vacante) {
      throw new Error(`Failed to seed vacante for ${application.role}`);
    }

    const cvVersionId = cvVersionsByName.get(application.cvVersion);

    if (!cvVersionId) {
      throw new Error(`Unknown cv version ${application.cvVersion}`);
    }

    const recruiter = "recruiter" in application ? application.recruiter : undefined;

    const [rama] = await db
      .insert(schema.applications)
      .values({
        usuarioId,
        vacanteId: vacante.id,
        cvVersionId,
        status: application.status,
        appliedDate: application.appliedDate,
        lastUpdated: application.lastUpdated,
        recruiterName: recruiter?.name,
        recruiterLinkedin: recruiter && "linkedin" in recruiter ? recruiter.linkedin : undefined,
        recruiterEmail: recruiter && "email" in recruiter ? recruiter.email : undefined,
        techStack: [...application.techStack],
        notes: "notes" in application ? application.notes : undefined,
        salary: "salary" in application ? application.salary : undefined,
        location: "location" in application ? application.location : undefined,
        source: "source" in application ? application.source : undefined,
        archived: "archived" in application ? application.archived : false,
      })
      .returning();

    if (!rama) {
      throw new Error(`Failed to seed application for ${application.company}`);
    }

    const feedbackConfig = FEEDBACK_BY_COMPANY[application.company];

    for (const [posicion, hito] of application.timeline.entries()) {
      const [createdHito] = await db
        .insert(schema.hitos)
        .values({
          ramaId: rama.id,
          tipo: hito.tipo,
          date: hito.date,
          status: hito.status,
          observaciones: "observaciones" in hito ? hito.observaciones : undefined,
          daysInStage: "daysInStage" in hito ? hito.daysInStage : undefined,
          // The demo branches are all external, so their Postulante wrote every hito (invariant 26).
          autorId: usuarioId,
          registradoEn: registradoEl(hito.date, posicion),
        })
        .returning();

      if (!createdHito) {
        throw new Error(`Failed to seed hito for ${application.company}`);
      }

      if (feedbackConfig && hito.status === feedbackConfig.hitoStatus) {
        await db.insert(schema.feedback).values({
          hitoId: createdHito.id,
          fechaEntrevista: feedbackConfig.fechaEntrevista,
          tipoEntrevista: feedbackConfig.tipoEntrevista,
          scoreTecnico: feedbackConfig.scoreTecnico,
          scoreCultura: feedbackConfig.scoreCultura,
          comentarios: feedbackConfig.comentarios,
          habilidadesFaltantes: [...feedbackConfig.habilidadesFaltantes],
        });
        feedbackCount += 1;
      }
    }

    if (!rama.archived && !TERMINAL_STATUSES.includes(rama.status as ApplicationStatus)) {
      await db.insert(schema.recordatorios).values({
        ramaId: rama.id,
        fechaVencimiento: addDays(application.lastUpdated, FOLLOWUP_DUE_DAYS),
        diasInactividad: FOLLOWUP_DAYS_INACTIVE,
        estado: "pendiente",
      });
      recordatorioCount += 1;
    }
  }

  return { recordatorioCount, feedbackCount };
}

type PasoDelRecruiter = Pick<typeof schema.hitos.$inferInsert, "tipo" | "status" | "date" | "daysInStage" | "observaciones">;

interface RamaPublicadaDemo {
  vacante: typeof schema.vacantes.$inferSelect;
  postulanteId: string;
  recruiterUsuarioId: string;
  cvVersionId: string;
  aplicadaEl: string;
  pasos?: readonly PasoDelRecruiter[];
}

/** An application to a published Vacante: the two hitos that applying records, then the Recruiter's. */
async function seedRamaPublicada(db: Executor, { vacante, postulanteId, recruiterUsuarioId, cvVersionId, aplicadaEl, pasos = [] }: RamaPublicadaDemo) {
  const hoy = hoyArgentina();
  const ultimo = pasos.at(-1);
  const [rama] = await db
    .insert(schema.applications)
    .values({
      usuarioId: postulanteId,
      recruiterUsuarioId,
      vacanteId: vacante.id,
      cvVersionId,
      status: ultimo?.status ?? "Enviado",
      appliedDate: aplicadaEl,
      lastUpdated: ultimo?.date ?? aplicadaEl,
      recruiterName: "Demo Recruiter",
      techStack: vacante.tecnologiasRequeridas,
      location: "Remoto",
      source: "JobBranch",
    })
    .returning();

  if (!rama) {
    throw new Error(`Failed to seed the application to ${vacante.titulo}`);
  }

  const hitos = [
    { tipo: "Postulación", status: "Enviado", date: aplicadaEl, autorId: postulanteId },
    // SYSTEM writes the assignment, so it has no author.
    { tipo: "Asignación de responsable", status: "Enviado", date: aplicadaEl, autorId: null, observaciones: "Responsable: Demo Recruiter, quien publicó la vacante." },
    ...pasos.map((paso) => ({ ...paso, autorId: recruiterUsuarioId })),
  ];

  for (const [posicion, hito] of hitos.entries()) {
    // Noon of today may still be ahead, so what happens today takes the database's clock.
    await db.insert(schema.hitos).values({ ...hito, ramaId: rama.id, registradoEn: hito.date < hoy ? registradoEl(hito.date, posicion) : undefined });
  }
}

/** One vacancy per state, the demo Postulante's alert that matches them, and applications to the four that were published. */
async function seedPublicaciones(db: Executor, recruiterUsuarioId: string, postulanteId: string, cvVersionId: string) {
  const hoy = hoyArgentina();
  const [empresa] = await db.insert(schema.empresas).values({ nombre: "JobBranch Demo", industria: "Tecnología" }).returning();

  if (!empresa) {
    throw new Error("Failed to seed the demo recruiter's empresa");
  }

  const publicadaEn = new Date(`${addDays(hoy, -40)}T12:00:00Z`);
  const comunes = {
    recruiterUsuarioId,
    empresaId: empresa.id,
    descripcion: "Buscamos una persona para sumarse al equipo de producto.",
    rangoSalarial: "No especificado",
    modalidad: "Remoto",
    seniority: "Senior",
    fechaPublicacion: publicadaEn,
    fechaVencimiento: addDays(hoy, 30),
    // Seeded as already announced: starting the API must not notify anyone about demo data.
    suscriptoresNotificadosEn: publicadaEn,
  } as const;
  const [publicada, pausada, vencida, cerrada] = await db
    .insert(schema.vacantes)
    .values([
      { ...comunes, titulo: "Frontend Engineer", tecnologiasRequeridas: ["React", "TypeScript"], estado: "Publicada" },
      { ...comunes, titulo: "Backend Engineer", tecnologiasRequeridas: ["Node.js", "PostgreSQL"], estado: "Pausada" },
      { ...comunes, titulo: "Full Stack Developer", tecnologiasRequeridas: ["React", "Node.js"], estado: "Vencida", fechaVencimiento: addDays(hoy, -5) },
      { ...comunes, titulo: "Java Developer", tecnologiasRequeridas: ["Java"], estado: "Cerrada", fechaCierre: new Date() },
      {
        ...comunes,
        titulo: "DevOps Engineer",
        tecnologiasRequeridas: ["Docker"],
        estado: "Borrador",
        fechaPublicacion: null,
        fechaVencimiento: null,
        suscriptoresNotificadosEn: null,
      },
    ])
    .returning();

  if (!publicada || !pausada || !vencida || !cerrada) {
    throw new Error("Failed to seed the demo vacantes");
  }

  await db.insert(schema.suscripciones).values({ usuarioId: postulanteId, tecnologias: ["React", "TypeScript"], modalidad: "Remoto", estado: "Activa" });

  const partes = { postulanteId, recruiterUsuarioId, cvVersionId };
  await seedRamaPublicada(db, { ...partes, vacante: publicada, aplicadaEl: hoy });
  // Three older processes, so that follow-up and analytics have something to show.
  await seedRamaPublicada(db, {
    ...partes,
    vacante: vencida,
    aplicadaEl: addDays(hoy, -20),
    pasos: [{ tipo: "RRHH", status: "RRHH", date: addDays(hoy, -10), daysInStage: 10 }],
  });
  await seedRamaPublicada(db, {
    ...partes,
    vacante: pausada,
    aplicadaEl: addDays(hoy, -30),
    pasos: [
      { tipo: "RRHH", status: "RRHH", date: addDays(hoy, -24), daysInStage: 6 },
      { tipo: "Entrevista Técnica", status: "Entrevista Técnica", date: addDays(hoy, -16), daysInStage: 8 },
    ],
  });
  await seedRamaPublicada(db, {
    ...partes,
    vacante: cerrada,
    aplicadaEl: addDays(hoy, -35),
    pasos: [{ tipo: "Candidato Rechazado", status: "Rechazado", date: addDays(hoy, -21), daysInStage: 14, observaciones: "Buscamos más experiencia en Java para este puesto." }],
  });
}

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle(pool, { schema });

  // The catalog goes first: the demo Postulante and the Administrador are created holding their role's default
  // roots, which are rows of the catalog. The sync also hands any Persona that already exists without roots
  // (a database seeded before the matrix) its role's roots.
  const repository = new DrizzleComponentePermisoRepository(db);
  const factories = crearFactories(repository);
  await new SincronizarMatrizUseCase(repository, factories, new AppLogger()).execute();

  const { recordatorioCount, feedbackCount } = await db.transaction(async (tx) => {
    // Reverse FK order so re-running the seeder never duplicates rows; the demo user
    // itself stays stable via seedDemoUser's email guard.
    await tx.delete(schema.notificaciones);
    await tx.delete(schema.suscripcionCoincidencias);
    await tx.delete(schema.suscripciones);
    await tx.delete(schema.mensajes);
    await tx.delete(schema.conversaciones);
    await tx.delete(schema.feedback);
    await tx.delete(schema.recordatorios);
    await tx.delete(schema.hitos);
    await tx.delete(schema.applications);
    // A CvVersion can reference the vacante it was snapshotted for.
    await tx.delete(schema.cvVersions);
    await tx.delete(schema.vacantes);
    await tx.delete(schema.empresas);

    const demoUser = await seedDemoUser(tx, DEMO_EMAIL, "Demo Postulante");
    await seedDemoPersona(tx, { tipo: "postulante" }, demoUser.id, factories.postulante.raicesPorDefecto());
    const demoRecruiter = await seedDemoUser(tx, DEMO_RECRUITER_EMAIL, "Demo Recruiter");
    const perfilPublico = "https://www.linkedin.com/company/jobbranch-demo";
    await seedDemoPersona(tx, { tipo: "recruiter", perApellido: "Recruiter", linkedin: perfilPublico }, demoRecruiter.id, factories.recruiter.raicesPorDefecto());
    const segundoRecruiter = await seedDemoUser(tx, DEMO_SECOND_RECRUITER_EMAIL, "Demo Recruiter 2");
    await seedDemoPersona(tx, { tipo: "recruiter", perApellido: "Recruiter 2", linkedin: null }, segundoRecruiter.id, factories.recruiter.raicesPorDefecto());
    await seedAdministrador(tx, factories.administrador.raicesPorDefecto());
    const candidata = await seedDemoUser(tx, DEMO_CANDIDATE_EMAIL, "Demo Candidata");
    await seedDemoPersona(tx, { tipo: "postulante" }, candidata.id, factories.postulante.raicesPorDefecto());
    await seedCvVersions(tx, candidata.id, [CV_CANDIDATA]);
    const cvVersionsByName = await seedCvVersions(tx, demoUser.id, CV_VERSIONS);
    const cvVersionId = cvVersionsByName.get("v2.1 — React + TypeScript");

    if (!cvVersionId) {
      throw new Error("The demo CV version is missing");
    }

    const resumen = await seedApplications(tx, demoUser.id, cvVersionsByName);
    await seedPublicaciones(tx, demoRecruiter.id, demoUser.id, cvVersionId);

    return resumen;
  });

  await pool.end();

  console.log(
    `Seeded demo user ${DEMO_EMAIL} with ${CV_VERSIONS.length} CV versions, ${APPLICATIONS.length} applications, ${recordatorioCount} recordatorios, and ${feedbackCount} feedback entries.`,
  );
  console.log(`Seeded demo recruiter ${DEMO_RECRUITER_EMAIL} with one vacante per state and four applications of the demo user.`);
  console.log(`Seeded demo recruiter ${DEMO_SECOND_RECRUITER_EMAIL} with no vacante, for the Administrador to reassign a branch to.`);
  console.log(`Seeded ${DEMO_CANDIDATE_EMAIL} with an Output Profile and no application, for the recruiter to add.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
