import "dotenv/config";
import { type ApplicationStatus, type CreateFeedbackInput, TERMINAL_STATUSES } from "@repo/models";
import bcrypt from "bcrypt";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { envSchema } from "../config/env.validation";
import { DrizzleCatalogoPlantillas } from "../modules/evaluaciones/infrastructure/drizzle-catalogo-plantillas.repository";
import { DrizzleRepositorioEvaluaciones } from "../modules/evaluaciones/infrastructure/drizzle-evaluaciones.repository";
import { DrizzleRepositorioResultados } from "../modules/evaluaciones/infrastructure/drizzle-resultados.repository";
import { calculateDaysSince } from "../modules/followup/domain/followup.utils";
import { insertarPersonaConRaices } from "../modules/persona/infrastructure/drizzle-persona.repository";
import { crearFactories } from "../modules/security/application/factories/matriz-permisos.factory";
import { SincronizarMatrizUseCase } from "../modules/security/application/use-cases/sincronizar-matriz.use-case";
import { DrizzleComponentePermisoRepository } from "../modules/security/infrastructure/drizzle-componente-permiso.repository";
import { Cipher } from "../shared/crypto/cipher";
import { AppLogger } from "../shared/logger/app.logger";
import { hoyArgentina } from "../shared/time/fecha-argentina";
import * as schema from "./schema/index";
import { evaluacionesDemo, instantesDeSusHitos, plantillasDemo } from "./seed-evaluaciones";

const DEMO_EMAIL = "demo@jobbranch.dev";
const DEMO_RECRUITER_EMAIL = "recruiter@jobbranch.dev";
/** Has no vacancy: someone for the Administrador to reassign a branch to. */
const DEMO_SECOND_RECRUITER_EMAIL = "recruiter2@jobbranch.dev";
const DEMO_CANDIDATE_EMAIL = "demo2@jobbranch.dev";
const DEMO_PASSWORD = "JobBranch#2024";

type Db = ReturnType<typeof drizzle<typeof schema>>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Executor = Db | Tx;

/** The default warning period: a branch that has waited this long has a reminder. */
const FOLLOWUP_DUE_DAYS = 7;

function addDays(dateStr: string, days: number): string {
  const date = new Date(`${dateStr}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** A seeded hito was recorded on its own date, one minute per position so that two of one day keep their order. */
function registradoEl(date: string, posicion: number): Date {
  return new Date(Date.parse(`${date}T12:00:00Z`) + posicion * 60_000);
}

/** The demo Postulante's own post-mortems, one on the technical interview of each of these processes. */
const FEEDBACK_BY_COMPANY: Record<string, CreateFeedbackInput> = {
  "Mercado Libre": {
    scoreTecnico: 4,
    scoreCultura: 4,
    fortalezas: "Buen manejo de React y TypeScript; resolví con solidez los problemas de whiteboard.",
    debilidades: "Poca práctica con infraestructura en la nube.",
    veredicto: "Buena entrevista: repasar AWS antes de la próxima instancia.",
    habilidadesFaltantes: ["AWS avanzado"],
  },
  "Santander Tech": {
    scoreTecnico: 5,
    scoreCultura: 5,
    fortalezas: "Liderazgo demostrado en las preguntas de arquitectura.",
    debilidades: "Respuestas largas cuando la pregunta pedía un ejemplo corto.",
    veredicto: "Entrevista técnica sólida.",
    habilidadesFaltantes: [],
  },
  Ualá: {
    scoreTecnico: 3,
    scoreCultura: 4,
    fortalezas: "Buen dominio de React.",
    debilidades: "Poca experiencia en el backend que usan.",
    veredicto: "Reforzar microservicios y Kotlin.",
    habilidadesFaltantes: ["Kotlin", "Microservicios"],
  },
};

/** What the demo Recruiter wrote about the demo Postulante's technical interview for one of their vacancies. */
const FEEDBACK_DEL_RECRUITER: CreateFeedbackInput = {
  scoreTecnico: 4,
  scoreCultura: 5,
  fortalezas: "Diseñó bien la API y explicó sus decisiones.",
  debilidades: "Poca experiencia operando servicios en producción.",
  veredicto: "Sigue en el proceso.",
  habilidadesFaltantes: ["Kubernetes"],
};

/** Never a `borrador`: every seeded version has a file. */
interface CvVersionDemo {
  name: string;
  focus: string;
  tags: readonly string[];
  estado: "disponible" | "seleccionado_salida";
  esPerfilSalida: boolean;
  cartaPresentacion?: string;
}

/** The second demo Postulante's only version: someone for the demo Recruiter to add to a vacancy. */
const CV_CANDIDATA: CvVersionDemo = {
  name: "v1.0 — Backend",
  focus: "Backend",
  tags: ["node", "postgresql"],
  estado: "seleccionado_salida",
  esPerfilSalida: true,
};

const CV_VERSIONS: readonly CvVersionDemo[] = [
  { name: "v1.0 — Fullstack General", focus: "General", tags: ["fullstack", "general"], estado: "disponible", esPerfilSalida: false },
  { name: "v2.0 — Frontend Focused", focus: "Frontend", tags: ["frontend"], estado: "disponible", esPerfilSalida: false },
  {
    name: "v2.1 — React + TypeScript",
    focus: "Frontend",
    tags: ["frontend", "react", "typescript"],
    estado: "seleccionado_salida",
    esPerfilSalida: true,
    cartaPresentacion: "Hola: hace cinco años que construyo interfaces con React y TypeScript, y me gustaría sumarme a su equipo de producto.",
  },
  {
    name: "v3.0 — Senior + Leadership",
    focus: "Senior",
    tags: ["senior", "leadership"],
    estado: "disponible",
    esPerfilSalida: false,
    cartaPresentacion: "Hola: en mis últimos dos proyectos lideré equipos de frontend. Busco un rol donde seguir haciéndolo.",
  },
];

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

/** A one-page PDF that says which demo version it is, written by hand so that the seed needs no library. */
function pdfDeDemo(texto: string): Buffer {
  // WinAnsiEncoding is one byte per character, so below a string's length is its size in bytes. The em dash sits at 0x97.
  const escapado = texto.replace(/[\\()]/g, "\\$&").replaceAll("—", "\x97");
  const contenido = `BT /F1 18 Tf 72 720 Td (${escapado}) Tj ET`;
  const objetos = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = objetos.map((objeto, indice) => {
    const offset = pdf.length;
    pdf += `${indice + 1} 0 obj\n${objeto}\nendobj\n`;
    return offset;
  });
  const xref = pdf.length;
  // Each entry of the table is exactly 20 bytes: a 10-digit offset, a generation and the in-use mark.
  const entradas = offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");

  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${entradas}`;
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

  return Buffer.from(pdf, "latin1");
}

async function seedCvVersions(db: Executor, cipher: Cipher, usuarioId: string, versiones: readonly CvVersionDemo[]) {
  const cvVersionsByName = new Map<string, string>();

  for (const cv of versiones) {
    const archivo = pdfDeDemo(cv.name);
    const [row] = await db
      .insert(schema.cvVersions)
      .values({
        usuarioId,
        name: cv.name,
        focus: cv.focus,
        tags: [...cv.tags],
        esPerfilSalida: cv.esPerfilSalida,
        estado: cv.estado,
        archivoCv: cipher.encrypt(archivo),
        archivoNombre: `${cv.name}.pdf`,
        archivoTipo: "application/pdf",
        tamanioBytes: archivo.length,
        cartaPresentacion: cv.cartaPresentacion && cipher.encryptText(cv.cartaPresentacion),
      })
      .returning();

    if (!row) {
      throw new Error(`Failed to seed cv version ${cv.name}`);
    }

    cvVersionsByName.set(cv.name, row.id);
  }

  return cvVersionsByName;
}

/** A seeded Feedback, stored as the repository stores one: the Hito's date and type, and the three texts encrypted. */
async function seedFeedback(db: Executor, cipher: Cipher, hito: typeof schema.hitos.$inferSelect, feedback: CreateFeedbackInput) {
  await db.insert(schema.feedback).values({
    ...feedback,
    hitoId: hito.id,
    fechaEntrevista: hito.date,
    tipoEntrevista: hito.tipo,
    fortalezas: cipher.encryptText(feedback.fortalezas),
    debilidades: cipher.encryptText(feedback.debilidades),
    veredicto: cipher.encryptText(feedback.veredicto),
  });
}

async function seedApplications(db: Executor, cipher: Cipher, usuarioId: string, cvVersionsByName: Map<string, string>) {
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

      if (feedbackConfig && hito.tipo === "Entrevista Técnica") {
        await seedFeedback(db, cipher, createdHito, feedbackConfig);
        feedbackCount += 1;
      }
    }
  }

  return feedbackCount;
}

/** A pending reminder for each active branch past the warning period, as the daily job would have left it: one per branch. */
async function seedRecordatorios(db: Executor): Promise<number> {
  const ramas = await db.select().from(schema.applications);
  const enEspera = ramas.filter(
    (rama) => !rama.archived && !TERMINAL_STATUSES.includes(rama.status as ApplicationStatus) && calculateDaysSince(rama.lastUpdated) >= FOLLOWUP_DUE_DAYS,
  );

  await db.insert(schema.recordatorios).values(
    enEspera.map((rama) => ({
      ramaId: rama.id,
      fechaVencimiento: addDays(rama.lastUpdated, FOLLOWUP_DUE_DAYS),
      diasInactividad: FOLLOWUP_DUE_DAYS,
      estado: "pendiente",
    })),
  );

  return enEspera.length;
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

  const registrados: (typeof schema.hitos.$inferSelect)[] = [];

  for (const [posicion, hito] of hitos.entries()) {
    // Noon of today may still be ahead, so what happens today takes the database's clock.
    const [registrado] = await db
      .insert(schema.hitos)
      .values({ ...hito, ramaId: rama.id, registradoEn: hito.date < hoy ? registradoEl(hito.date, posicion) : undefined })
      .returning();

    if (!registrado) {
      throw new Error(`Failed to seed hito of the application to ${vacante.titulo}`);
    }

    registrados.push(registrado);
  }

  return { ramaId: rama.id, hitos: registrados };
}

/**
 * One vacancy per state, the demo Postulante's alert that matches them, and applications to the four that were published.
 * Returns how many Feedback entries it wrote, and the open applications by the title of their vacancy.
 */
async function seedPublicaciones(db: Executor, cipher: Cipher, recruiterUsuarioId: string, postulanteId: string, cvVersionId: string) {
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
  const sinRespuesta = await seedRamaPublicada(db, { ...partes, vacante: publicada, aplicadaEl: hoy });
  // Three older processes, so that follow-up and analytics have something to show.
  const conLlamada = await seedRamaPublicada(db, {
    ...partes,
    vacante: vencida,
    aplicadaEl: addDays(hoy, -20),
    pasos: [{ tipo: "RRHH", status: "RRHH", date: addDays(hoy, -10), daysInStage: 10 }],
  });
  const conEntrevista = await seedRamaPublicada(db, {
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

  const entrevista = conEntrevista.hitos.find(({ tipo }) => tipo === "Entrevista Técnica");

  if (!entrevista) {
    throw new Error("The demo technical interview is missing");
  }

  await seedFeedback(db, cipher, entrevista, FEEDBACK_DEL_RECRUITER);

  return {
    feedbackCount: 1,
    ramas: { "Frontend Engineer": sinRespuesta.ramaId, "Backend Engineer": conEntrevista.ramaId, "Full Stack Developer": conLlamada.ramaId },
  };
}

/**
 * The demo templates and the evaluations assigned on those applications, written by the application's own repositories
 * on the seed's transaction. Returns how many of each.
 */
async function seedEvaluaciones(tx: Tx, cipher: Cipher, ramas: Awaited<ReturnType<typeof seedPublicaciones>>["ramas"]) {
  const ahora = new Date();
  const catalogo = new DrizzleCatalogoPlantillas(tx);
  const evaluaciones = new DrizzleRepositorioEvaluaciones(tx, cipher);
  const resultados = new DrizzleRepositorioResultados(tx);
  const plantillas = plantillasDemo(ahora);

  for (const plantilla of Object.values(plantillas)) {
    await catalogo.agregar(plantilla);
  }

  const demos = evaluacionesDemo(ahora);

  for (const demo of demos) {
    const asignada = await evaluaciones.agregar(ramas[demo.puesto], plantillas[demo.plantilla].id, demo.asignar);
    const avanzada = asignada && (await evaluaciones.modificar(asignada.evaluacion.id, demo.avanzar));

    if (!avanzada) {
      throw new Error(`Failed to seed the evaluation of ${demo.puesto}`);
    }

    const { evaluacion, rama } = avanzada;
    // Empty unless it has a verdict.
    await resultados.guardar(evaluacion.id, evaluacion.puntajePorTecnologia());

    for (const { tipo, momento } of instantesDeSusHitos(evaluacion)) {
      await tx
        .update(schema.hitos)
        .set({ registradoEn: momento })
        .where(and(eq(schema.hitos.ramaId, rama.id), eq(schema.hitos.tipo, tipo), eq(schema.hitos.date, hoyArgentina(momento))));
    }
  }

  return { plantillas: Object.keys(plantillas).length, evaluaciones: demos.length };
}

async function main() {
  // Before anything is written: without the key of the API, the demo CVs and Feedback could not be read (ADR-0102).
  const clave = envSchema.shape.ENCRYPTION_KEY.safeParse(process.env.ENCRYPTION_KEY);

  if (!clave.success) {
    throw new Error("ENCRYPTION_KEY is missing or is not 32 bytes in base64: the seed needs it to encrypt the demo CVs and Feedback (apps/api/.env.example).");
  }

  const cipher = Cipher.fromBase64(clave.data);
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle(pool, { schema });

  // The catalog goes first: the demo Postulante and the Administrador are created holding their role's default
  // roots, which are rows of the catalog. The sync also hands any Persona that already exists without roots
  // (a database seeded before the matrix) its role's roots.
  const repository = new DrizzleComponentePermisoRepository(db);
  const factories = crearFactories(repository);
  await new SincronizarMatrizUseCase(repository, factories, new AppLogger()).execute();

  const { recordatorioCount, feedbackCount, evaluacionCounts } = await db.transaction(async (tx) => {
    // Reverse FK order so re-running the seeder never duplicates rows; the demo user
    // itself stays stable via seedDemoUser's email guard.
    await tx.delete(schema.notificaciones);
    await tx.delete(schema.suscripcionCoincidencias);
    await tx.delete(schema.suscripciones);
    await tx.delete(schema.mensajes);
    await tx.delete(schema.conversaciones);
    await tx.delete(schema.feedback);
    await tx.delete(schema.recordatorios);
    await tx.delete(schema.resultadosTecnologia);
    await tx.delete(schema.correccionesManuales);
    await tx.delete(schema.respuestasCandidato);
    await tx.delete(schema.evaluacionesTecnicas);
    await tx.delete(schema.opcionesRespuesta);
    await tx.delete(schema.preguntas);
    await tx.delete(schema.plantillasTest);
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
    await seedCvVersions(tx, cipher, candidata.id, [CV_CANDIDATA]);
    const cvVersionsByName = await seedCvVersions(tx, cipher, demoUser.id, CV_VERSIONS);
    const cvVersionId = cvVersionsByName.get("v2.1 — React + TypeScript");

    if (!cvVersionId) {
      throw new Error("The demo CV version is missing");
    }

    const delPostulante = await seedApplications(tx, cipher, demoUser.id, cvVersionsByName);
    const delRecruiter = await seedPublicaciones(tx, cipher, demoRecruiter.id, demoUser.id, cvVersionId);
    const evaluaciones = await seedEvaluaciones(tx, cipher, delRecruiter.ramas);
    // Last, once every demo branch of both kinds is in, and the evaluations have moved their last update.
    const recordatorios = await seedRecordatorios(tx);

    return { recordatorioCount: recordatorios, feedbackCount: delPostulante + delRecruiter.feedbackCount, evaluacionCounts: evaluaciones };
  });

  await pool.end();

  console.log(
    `Seeded demo user ${DEMO_EMAIL} with ${CV_VERSIONS.length} CV versions, ${APPLICATIONS.length} applications, ${recordatorioCount} recordatorios, and ${feedbackCount} feedback entries.`,
  );
  console.log(`Seeded demo recruiter ${DEMO_RECRUITER_EMAIL} with one vacante per state and four applications of the demo user.`);
  console.log(`Seeded ${evaluacionCounts.plantillas} test templates and ${evaluacionCounts.evaluaciones} evaluations on those applications.`);
  console.log(`Seeded demo recruiter ${DEMO_SECOND_RECRUITER_EMAIL} with no vacante, for the Administrador to reassign a branch to.`);
  console.log(`Seeded ${DEMO_CANDIDATE_EMAIL} with an Output Profile and no application, for the recruiter to add.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
