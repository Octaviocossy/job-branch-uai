import { z } from "zod";
import { plantillaResumenSchema } from "./plantilla.schema";
import { tecnologiaSchema } from "./tecnologia.schema";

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

const preguntaIntentoBase = { id: z.uuid(), enunciado: z.string(), puntaje: z.number().int(), tecnologia: tecnologiaSchema.nullable(), respuesta: z.string().nullable() };

/** What the Postulante reads of a question: never the correct option nor the rubric (invariant 31). */
export const preguntaIntentoSchema = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("opcion_multiple"), ...preguntaIntentoBase, opciones: z.array(z.object({ id: z.uuid(), texto: z.string() })) }),
  z.object({ tipo: z.literal("codigo"), ...preguntaIntentoBase, lenguaje: z.string(), plantillaCodigo: z.string().nullable() }),
]);

/** `GET /evaluaciones/:id/intento`: the test being taken, with what was answered so far. */
export const intentoSchema = z.object({
  evaluacionId: z.uuid(),
  titulo: z.string(),
  version: z.string(),
  puesto: z.string(),
  empresa: z.string(),
  segundosRestantes: z.number().int().nonnegative(),
  preguntas: z.array(preguntaIntentoSchema),
});

/** `PUT /evaluaciones/:id/respuestas/:preguntaId`: the id of the option, or the code. Empty clears the answer. */
export const registrarRespuestaSchema = z.object({ contenido: z.string().max(50_000) });

export const respuestaGuardadaSchema = z.object({ fechaRespuesta: z.iso.datetime(), segundosRestantes: z.number().int().nonnegative() });

/** `PUT /evaluaciones/:id/correcciones/:respuestaId`: a saved score is a draft until the verdict. */
export const calificarRespuestaSchema = z.object({
  puntaje: z.number().int().nonnegative(),
  observaciones: z.string().trim().min(1, "Escribí las observaciones").max(5000),
});

/** An answered code item as whoever scores it reads it. */
export const itemCorreccionSchema = z.object({
  respuestaId: z.uuid(),
  enunciado: z.string(),
  tecnologia: tecnologiaSchema.nullable(),
  lenguaje: z.string(),
  rubrica: z.string(),
  contenido: z.string(),
  puntajeMaximo: z.number().int(),
  correccion: z.object({ puntaje: z.number().int(), observaciones: z.string(), evaluador: z.string(), fecha: z.iso.datetime() }).nullable(),
});

/** Only for whoever corrects: it carries the rubrics and the observations (invariant 31). */
export const correccionSchema = z.object({
  evaluacion: evaluacionSchema,
  /** What the system scored: the multiple choice and the code items left blank. */
  automatico: z.object({ obtenido: z.number().int(), maximo: z.number().int() }),
  puntajeParcial: z.number().int(),
  items: z.array(itemCorreccionSchema),
});

/** The score of one corrected evaluation for one technology (RF25), approved at its template's own proportion. */
export const resultadoTecnologiaSchema = z.object({
  tecnologia: tecnologiaSchema,
  puntajeObtenido: z.number().int().nonnegative(),
  puntajeMaximo: z.number().int().positive(),
  aprobada: z.boolean(),
});

/**
 * `GET /evaluaciones/:id/resultado`: only once there is a verdict. It carries no key (invariant 31).
 * `impacto` is the ROI of the branch's CvVersion today, without and with this evaluation, as a proportion.
 * Null for the Recruiter, whose it is not to read.
 */
export const resultadoEvaluacionSchema = z.object({
  evaluacion: evaluacionSchema,
  tecnologias: z.array(resultadoTecnologiaSchema),
  impacto: z.object({ perfil: z.string(), antes: z.number(), despues: z.number() }).nullable(),
});

export type EvaluacionEstado = z.infer<typeof evaluacionEstadoSchema>;
export type Evaluacion = z.infer<typeof evaluacionSchema>;
export type AsignarEvaluacionInput = z.infer<typeof asignarEvaluacionSchema>;
export type EvaluacionesQuery = z.infer<typeof evaluacionesQuerySchema>;
export type PreguntaIntento = z.infer<typeof preguntaIntentoSchema>;
export type Intento = z.infer<typeof intentoSchema>;
export type RegistrarRespuestaInput = z.infer<typeof registrarRespuestaSchema>;
export type RespuestaGuardada = z.infer<typeof respuestaGuardadaSchema>;
export type CalificarRespuestaInput = z.infer<typeof calificarRespuestaSchema>;
export type ItemCorreccion = z.infer<typeof itemCorreccionSchema>;
export type Correccion = z.infer<typeof correccionSchema>;
export type ResultadoTecnologia = z.infer<typeof resultadoTecnologiaSchema>;
export type ResultadoEvaluacion = z.infer<typeof resultadoEvaluacionSchema>;
