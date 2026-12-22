import { z } from "zod";
import { applicationStatusSchema, hitoSchema } from "./hito.schema";

export const recruiterSchema = z.object({
  name: z.string().min(1),
  linkedin: z.string().optional(),
  email: z.email().optional(),
});

/** An account shown inside another resource: who it is and how to reach them, nothing else (invariant 3). */
export const parteSchema = z.object({
  usuarioId: z.uuid(),
  nombre: z.string().min(1),
  email: z.email(),
});

export const applicationSchema = z.object({
  id: z.uuid(),
  /** The Vacante it applies to. */
  vacanteId: z.uuid(),
  company: z.string().min(1),
  role: z.string().min(1),
  status: applicationStatusSchema,
  cvVersion: z.string().min(1),
  appliedDate: z.iso.date(),
  lastUpdated: z.iso.date(),
  /** The typed contact of an external branch. A published one has `responsable` instead. */
  recruiter: recruiterSchema.optional(),
  postulante: parteSchema,
  /** The Responsible Recruiter's account; null on an external branch (invariant 16). */
  responsable: parteSchema.nullable(),
  /** Whether the caller may add Hitos and Feedback, clone and archive (invariant 26). */
  puedeGestionar: z.boolean(),
  techStack: z.array(z.string()),
  notes: z.string().optional(),
  salary: z.string().optional(),
  location: z.string().optional(),
  source: z.string().optional(),
  archived: z.boolean().optional(),
  timeline: z.array(hitoSchema),
});

/** A branch may start at any stage but a rejection, which needs its reason and so is recorded as a Hito. */
export const estadoInicialSchema = applicationStatusSchema.exclude(["Rechazado"]);

/** `POST /branches`: a Postulante records a process found outside JobBranch. */
export const createApplicationSchema = applicationSchema
  .omit({ id: true, vacanteId: true, timeline: true, lastUpdated: true, archived: true, cvVersion: true, postulante: true, responsable: true, puedeGestionar: true })
  .extend({ status: estadoInicialSchema, cvVersionId: z.uuid("Elegí una versión de CV") });

/** `POST /branches/:id/clone`: a published branch goes to another published Vacante, an external one to another posting. */
export const cloneApplicationSchema = z.discriminatedUnion("destino", [
  z.object({ destino: z.literal("publicada"), vacanteId: z.uuid("Elegí una vacante") }),
  z.object({
    destino: z.literal("externa"),
    company: z.string().trim().min(1, "Ingresá la empresa"),
    role: z.string().trim().min(1, "Ingresá el puesto"),
  }),
]);

/** `POST /branches/:id/archive`: why the process leaves the boards, kept in the Archivo Hito. */
export const archiveApplicationSchema = z.object({ motivo: z.string().trim().min(1, "Ingresá el motivo").max(2000) });

export type Parte = z.infer<typeof parteSchema>;
export type ArchiveApplicationInput = z.infer<typeof archiveApplicationSchema>;
export type CloneApplicationInput = z.infer<typeof cloneApplicationSchema>;
export type Recruiter = z.infer<typeof recruiterSchema>;
export type Application = z.infer<typeof applicationSchema>;
export type CreateApplicationInput = z.infer<typeof createApplicationSchema>;
