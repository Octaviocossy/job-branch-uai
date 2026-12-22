import { z } from "zod";
import { tecnologiaSchema, tecnologiasSchema } from "./tecnologia.schema";

export const plantillaEstadoSchema = z.enum(["Borrador", "Activa", "Archivada"]);
/** The mix of a template's questions; unrelated to a Vacante's `modalidad`. */
export const plantillaModalidadSchema = z.enum(["Opción múltiple", "Código", "Mixta"]);

const MAX_PUNTAJE = 1000;
export const MAX_OPCIONES_PREGUNTA = 10;
export const MAX_PREGUNTAS_PLANTILLA = 50;

const preguntaBase = {
  enunciado: z.string().trim().min(1, "Escribí el enunciado").max(5000, "El enunciado admite hasta 5000 caracteres"),
  puntaje: z
    .number("Ingresá el puntaje")
    .int("El puntaje debe ser un número entero")
    .min(1, "El puntaje debe ser mayor que cero")
    .max(MAX_PUNTAJE, `El puntaje admite hasta ${MAX_PUNTAJE} puntos`),
  /** One of its template's technologies; null counts only toward the overall score. */
  tecnologia: tecnologiaSchema.nullable(),
};

const opcionBase = {
  texto: z.string().trim().min(1, "Completá la opción").max(500, "La opción admite hasta 500 caracteres"),
  esCorrecta: z.boolean(),
};

const codigoBase = {
  lenguaje: z.string().trim().max(40, "El lenguaje admite hasta 40 caracteres"),
  rubrica: z.string().trim().max(5000, "La rúbrica admite hasta 5000 caracteres"),
  plantillaCodigo: z.string().max(10_000, "El código inicial admite hasta 10000 caracteres").nullable(),
};

/** A question as it is saved. A draft may still lack options, a correct one, a language or a rubric. */
export const guardarPreguntaSchema = z.discriminatedUnion("tipo", [
  z.object({
    tipo: z.literal("opcion_multiple"),
    ...preguntaBase,
    opciones: z.array(z.object(opcionBase)).max(MAX_OPCIONES_PREGUNTA, `Una pregunta admite hasta ${MAX_OPCIONES_PREGUNTA} opciones`),
  }),
  z.object({ tipo: z.literal("codigo"), ...preguntaBase, ...codigoBase }),
]);

export const preguntaSchema = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("opcion_multiple"), id: z.uuid(), ...preguntaBase, opciones: z.array(z.object({ id: z.uuid(), ...opcionBase })) }),
  z.object({ tipo: z.literal("codigo"), id: z.uuid(), ...preguntaBase, ...codigoBase }),
]);

/** What a template is saved with. Publishing needs more, which the API checks: it is also what an Activa has to keep. */
export const guardarPlantillaSchema = z
  .object({
    titulo: z.string().trim().min(1, "Ingresá un título").max(200, "El título admite hasta 200 caracteres"),
    descripcion: z.string().trim().max(2000, "La descripción admite hasta 2000 caracteres").nullable(),
    tecnologias: tecnologiasSchema,
    duracionMinutos: z
      .number("Ingresá la duración")
      .int("La duración debe ser un número entero de minutos")
      .min(1, "La duración mínima es de 1 minuto")
      .max(480, "La duración admite hasta 480 minutos"),
    puntajeAprobacion: z
      .number("Ingresá el puntaje de aprobación")
      .int("El puntaje de aprobación debe ser un número entero")
      .min(1, "El puntaje de aprobación debe ser mayor que cero")
      // No template can add up to more, and the column is a 4-byte integer.
      .max(MAX_PREGUNTAS_PLANTILLA * MAX_PUNTAJE, `El puntaje de aprobación admite hasta ${MAX_PREGUNTAS_PLANTILLA * MAX_PUNTAJE} puntos`),
    preguntas: z.array(guardarPreguntaSchema).max(MAX_PREGUNTAS_PLANTILLA, `Una plantilla admite hasta ${MAX_PREGUNTAS_PLANTILLA} preguntas`),
  })
  .superRefine((plantilla, contexto) => {
    plantilla.preguntas.forEach((pregunta, indice) => {
      if (pregunta.tecnologia !== null && !plantilla.tecnologias.includes(pregunta.tecnologia)) {
        contexto.addIssue({ code: "custom", path: ["preguntas", indice, "tecnologia"], message: "Elegí una de las tecnologías de la plantilla" });
      }
    });
  });

/** One rule that a template breaks, as `PLANTILLA_INCOMPLETA` lists them for a form to mark. */
export const problemaPlantillaSchema = z.object({
  /** The field it belongs to: `tecnologias`, `preguntas`, `puntajeAprobacion` or `preguntas.{i}`. */
  campo: z.string(),
  mensaje: z.string(),
});

export const plantillaResumenSchema = z.object({
  id: z.uuid(),
  titulo: z.string(),
  version: z.string(),
  estado: plantillaEstadoSchema,
  /** Null while it has no question. */
  modalidad: plantillaModalidadSchema.nullable(),
  tecnologias: z.array(tecnologiaSchema),
  duracionMinutos: z.number().int(),
  puntajeAprobacion: z.number().int(),
  puntajeTotal: z.number().int(),
  cantidadPreguntas: z.number().int().nonnegative(),
  /** How many evaluations were assigned from it. With any, it is no longer edited, only derived. */
  evaluaciones: z.number().int().nonnegative(),
});

export const plantillaTestSchema = plantillaResumenSchema.extend({
  descripcion: z.string().nullable(),
  fechaPublicacion: z.iso.datetime().nullable(),
  preguntas: z.array(preguntaSchema),
});

export type PlantillaEstado = z.infer<typeof plantillaEstadoSchema>;
export type PlantillaModalidad = z.infer<typeof plantillaModalidadSchema>;
export type GuardarPregunta = z.infer<typeof guardarPreguntaSchema>;
export type GuardarPlantillaInput = z.infer<typeof guardarPlantillaSchema>;
export type PreguntaModel = z.infer<typeof preguntaSchema>;
export type ProblemaPlantilla = z.infer<typeof problemaPlantillaSchema>;
export type PlantillaResumen = z.infer<typeof plantillaResumenSchema>;
export type PlantillaTest = z.infer<typeof plantillaTestSchema>;
