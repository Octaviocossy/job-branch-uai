import { z } from "zod";
import { tecnologiaSchema, tecnologiasRequeridasSchema } from "./tecnologia.schema";
import { modalidadSchema, senioritySchema } from "./vacante.schema";

export const MAX_SUSCRIPCIONES_ACTIVAS = 5;

export const suscripcionEstadoSchema = z.enum(["Activa", "Pausada"]);

/** A null `modalidad` or `seniority` means any. */
export const suscripcionSchema = z.object({
  id: z.uuid(),
  usuarioId: z.uuid(),
  tecnologias: z.array(tecnologiaSchema),
  modalidad: modalidadSchema.nullable(),
  seniority: senioritySchema.nullable(),
  estado: suscripcionEstadoSchema,
  fechaCreacion: z.iso.datetime(),
});

export const guardarSuscripcionSchema = z.object({
  tecnologias: tecnologiasRequeridasSchema,
  modalidad: modalidadSchema.nullable().default(null),
  seniority: senioritySchema.nullable().default(null),
});

export const suscripcionItemSchema = suscripcionSchema.extend({ vacantesNotificadas: z.number().int().nonnegative() });

export const suscripcionListadoSchema = z.object({
  items: z.array(suscripcionItemSchema),
  activas: z.number().int().nonnegative(),
  maximo: z.number().int().positive(),
});

export type SuscripcionEstado = z.infer<typeof suscripcionEstadoSchema>;
export type Suscripcion = z.infer<typeof suscripcionSchema>;
export type GuardarSuscripcionInput = z.infer<typeof guardarSuscripcionSchema>;
export type SuscripcionItem = z.infer<typeof suscripcionItemSchema>;
export type SuscripcionListado = z.infer<typeof suscripcionListadoSchema>;
