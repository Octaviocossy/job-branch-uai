import { z } from "zod";

export const applicationStatusSchema = z.enum(["Enviado", "Entrevista Técnica", "RRHH", "Oferta", "Rechazado"]);

export type ApplicationStatus = z.infer<typeof applicationStatusSchema>;

export const PIPELINE_STAGES: ApplicationStatus[] = ["Enviado", "RRHH", "Entrevista Técnica", "Oferta", "Rechazado"];

/** Statuses that end a process. Archiving is not one of them: it is a flag on the Application, which keeps its status. */
export const TERMINAL_STATUSES: ApplicationStatus[] = ["Oferta", "Rechazado"];

/** What happened. The four recorded by hand move the Application; the system's own actions write the rest. */
export const hitoTipoSchema = z.enum([
  "Postulación",
  "RRHH",
  "Entrevista Técnica",
  "Oferta",
  "Candidato Rechazado",
  "Archivo",
  "Asignación de responsable",
  "Reactivación",
  "Evaluación asignada",
  "Evaluación entregada",
  "Evaluación corregida",
  "Evaluación vencida",
]);

export const hitoTipoRegistrableSchema = hitoTipoSchema.extract(["RRHH", "Entrevista Técnica", "Oferta", "Candidato Rechazado"]);

/** What an EvaluacionTecnica records on its Application: none of them moves it. */
export const hitoDeEvaluacionSchema = hitoTipoSchema.extract(["Evaluación asignada", "Evaluación entregada", "Evaluación corregida", "Evaluación vencida"]);

export type HitoTipo = z.infer<typeof hitoTipoSchema>;
export type HitoTipoRegistrable = z.infer<typeof hitoTipoRegistrableSchema>;
export type HitoDeEvaluacionTipo = z.infer<typeof hitoDeEvaluacionSchema>;

/** The status a recorded Hito moves its Application to. */
export const ESTADO_DE_HITO: Record<HitoTipoRegistrable, ApplicationStatus> = {
  RRHH: "RRHH",
  "Entrevista Técnica": "Entrevista Técnica",
  Oferta: "Oferta",
  "Candidato Rechazado": "Rechazado",
};

/** `usuarioId` is null and `nombre` is "SYSTEM" when the application itself recorded the Hito. */
export const hitoEmisorSchema = z.object({ usuarioId: z.uuid().nullable(), nombre: z.string().min(1) });

export type HitoEmisor = z.infer<typeof hitoEmisorSchema>;

export const hitoSchema = z.object({
  id: z.uuid(),
  ramaId: z.uuid(),
  tipo: hitoTipoSchema,
  /** The execution date the author chose. */
  date: z.iso.date(),
  /** The Application's status once this Hito was recorded. */
  status: applicationStatusSchema,
  /** Server time; orders the timeline. */
  registradoEn: z.iso.datetime(),
  emisor: hitoEmisorSchema,
  /** Absent when there is none, and when the caller may not read it (invariant 25). */
  observaciones: z.string().optional(),
  daysInStage: z.number().int().nonnegative().optional(),
  fechaRecordatorioFollowUp: z.iso.date().optional(),
  /** Always false for who may not read it: on a published branch the Postulante never learns a Feedback exists. */
  tieneFeedback: z.boolean(),
});

/** `POST /branches/:id/hitos`. Status, issuer and server time are the API's. */
export const createHitoSchema = z
  .object({
    tipo: hitoTipoRegistrableSchema,
    date: z.iso.date("Ingresá una fecha válida"),
    observaciones: z.string().trim().min(1).max(2000).optional(),
    fechaRecordatorioFollowUp: z.iso.date().optional(),
  })
  .refine((input) => input.tipo !== "Candidato Rechazado" || input.observaciones !== undefined, {
    path: ["observaciones"],
    message: "Un rechazo necesita observaciones",
  });

export type Hito = z.infer<typeof hitoSchema>;
export type CreateHitoInput = z.infer<typeof createHitoSchema>;
