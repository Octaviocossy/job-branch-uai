import { z } from "zod";
import { plantillaResumenSchema } from "./plantilla.schema";

/** The lifecycle of an EvaluacionTecnica (fig. 14.4). */
export const evaluacionEstadoSchema = z.enum(["Asignada", "EnCurso", "Entregada", "CorreccionAutomatica", "PendienteRevision", "Corregida", "Vencida", "Archivada"]);

/** One assignment of a PlantillaTest to an Application, as either of its parties reads it. */
export const evaluacionSchema = z.object({
  id: z.uuid(),
  ramaId: z.uuid(),
  plantilla: plantillaResumenSchema.pick({ titulo: true, version: true, tecnologias: true, duracionMinutos: true, puntajeAprobacion: true, cantidadPreguntas: true }),
  puesto: z.string().min(1),
  empresa: z.string().min(1),
  postulante: z.string().min(1),
  estado: evaluacionEstadoSchema,
  fechaAsignacion: z.iso.datetime(),
  fechaLimite: z.iso.datetime(),
  fechaInicio: z.iso.datetime().nullable(),
  fechaEntrega: z.iso.datetime().nullable(),
  fechaVeredicto: z.iso.datetime().nullable(),
  puntajeMaximo: z.number().int().positive(),
  /** Null until the verdict, for both parties. */
  puntajeObtenido: z.number().int().nonnegative().nullable(),
  aprobada: z.boolean().nullable(),
  /** Whether the reader is the one who corrects it. Computed for each reader, never stored. */
  puedeCorregir: z.boolean(),
});

/** `POST /evaluaciones`. The deadline is an instant: it carries its own zone. */
export const asignarEvaluacionSchema = z.object({ ramaId: z.uuid(), plantillaId: z.uuid(), fechaLimite: z.iso.datetime({ offset: true }) });

/** `GET /evaluaciones`: every evaluation of the reader's branches, or those of one of them. */
export const evaluacionesQuerySchema = z.object({ ramaId: z.uuid().optional() });

export type EvaluacionEstado = z.infer<typeof evaluacionEstadoSchema>;
export type Evaluacion = z.infer<typeof evaluacionSchema>;
export type AsignarEvaluacionInput = z.infer<typeof asignarEvaluacionSchema>;
export type EvaluacionesQuery = z.infer<typeof evaluacionesQuerySchema>;
