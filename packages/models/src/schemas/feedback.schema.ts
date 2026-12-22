import { z } from "zod";
import { hitoTipoSchema } from "./hito.schema";

/** The Hitos that evaluate a candidate, the only ones that take a Feedback (RF_Core_04 rule 1). */
export const hitoEvaluativoSchema = hitoTipoSchema.extract(["RRHH", "Entrevista Técnica"]);

const SCORE = "Ingresá un puntaje del 1 al 5";

const scoreSchema = z.number(SCORE).int(SCORE).min(1, SCORE).max(5, SCORE);
const textoSchema = z.string().trim().min(1, "Completá este campo").max(2000, "Hasta 2000 caracteres");

export const feedbackSchema = z.object({
  id: z.uuid(),
  hitoId: z.uuid(),
  /** Both come from the Hito, never from the caller. */
  fechaEntrevista: z.iso.date(),
  tipoEntrevista: hitoEvaluativoSchema,
  scoreTecnico: scoreSchema,
  scoreCultura: scoreSchema,
  fortalezas: textoSchema,
  debilidades: textoSchema,
  veredicto: textoSchema,
  habilidadesFaltantes: z.array(z.string().trim().min(1)),
});

/** `POST /branches/:id/hitos/:hitoId/feedback`. */
export const createFeedbackSchema = feedbackSchema.omit({ id: true, hitoId: true, fechaEntrevista: true, tipoEntrevista: true });

export type Feedback = z.infer<typeof feedbackSchema>;
export type CreateFeedbackInput = z.infer<typeof createFeedbackSchema>;
