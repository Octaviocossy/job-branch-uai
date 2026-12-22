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

/** Only an https address of linkedin.com, because the web renders it as a link. */
export const linkedinUrlSchema = z.url({
  protocol: /^https$/,
  hostname: /(^|\.)linkedin\.com$/,
  // Kept as the URL it was read as: "https:linkedin.com" would otherwise render as a link relative to the page.
  normalize: true,
  error: "Ingresá una dirección https de linkedin.com",
});

/** The contact a Postulante types on an external branch. Its LinkedIn is kept without the scheme, however it was pasted. */
export const recruiterContactoSchema = recruiterSchema.extend({
  name: z.string().trim().min(1, "Ingresá el nombre del reclutador"),
  linkedin: z
    .string()
    .trim()
    .transform((value) => value.replace(/^https?:\/\//i, ""))
    .refine((value) => linkedinUrlSchema.safeParse(`https://${value}`).success, "Ingresá una dirección de linkedin.com")
    .optional(),
  email: z.email("Ingresá un email válido").optional(),
});

/** The account of a Recruiter, with the LinkedIn they chose to show. */
export const recruiterResponsableSchema = parteSchema.extend({ linkedin: linkedinUrlSchema.optional() });

export const applicationSchema = z.object({
  id: z.uuid(),
  /** The Vacante it applies to. */
  vacanteId: z.uuid(),
  company: z.string().min(1),
  role: z.string().min(1),
  status: applicationStatusSchema,
  cvVersion: z.string().min(1),
  cvVersionId: z.uuid(),
  /** The cover letter of the CvVersion; only on `GET /branches/:id`. */
  cartaPresentacion: z.string().optional(),
  appliedDate: z.iso.date(),
  lastUpdated: z.iso.date(),
  /** The typed contact of an external branch. A published one has `responsable` instead. */
  recruiter: recruiterSchema.optional(),
  postulante: parteSchema,
  /** The Responsible Recruiter's account; null on an external branch (invariant 16). */
  responsable: recruiterResponsableSchema.nullable(),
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

/** `GET /admin/branches`: enough to reassign or reactivate, without notes, texts or timeline. */
export const branchSummarySchema = applicationSchema
  .pick({ id: true, company: true, role: true, status: true, appliedDate: true, lastUpdated: true, postulante: true, responsable: true })
  .extend({ archived: z.boolean() });

export const branchSummariesSchema = z.object({ items: z.array(branchSummarySchema) });

/** `POST /admin/branches/:id/reassign`: the Recruiter who takes the branch over. */
export const reassignBranchSchema = z.object({ recruiterId: z.uuid("Elegí un reclutador") });

/** A branch may start at any stage but a rejection, which needs its reason and so is recorded as a Hito. */
export const estadoInicialSchema = applicationStatusSchema.exclude(["Rechazado"]);

/** `POST /branches`: a Postulante records a process found outside JobBranch. */
export const createApplicationSchema = applicationSchema
  .omit({
    id: true,
    vacanteId: true,
    timeline: true,
    lastUpdated: true,
    archived: true,
    cvVersion: true,
    cvVersionId: true,
    cartaPresentacion: true,
    postulante: true,
    responsable: true,
    puedeGestionar: true,
  })
  .extend({ status: estadoInicialSchema, cvVersionId: z.uuid("Elegí una versión de CV"), recruiter: recruiterContactoSchema.optional() });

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
export type RecruiterResponsable = z.infer<typeof recruiterResponsableSchema>;
export type BranchSummary = z.infer<typeof branchSummarySchema>;
export type BranchSummaries = z.infer<typeof branchSummariesSchema>;
export type ReassignBranchInput = z.infer<typeof reassignBranchSchema>;
export type ArchiveApplicationInput = z.infer<typeof archiveApplicationSchema>;
export type CloneApplicationInput = z.infer<typeof cloneApplicationSchema>;
export type Recruiter = z.infer<typeof recruiterSchema>;
export type Application = z.infer<typeof applicationSchema>;
export type CreateApplicationInput = z.infer<typeof createApplicationSchema>;
