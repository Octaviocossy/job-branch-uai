import { z } from "zod";
import type { PersonaTipo } from "./persona.schema";

export const notificacionTipoSchema = z.enum([
  "NUEVA_VACANTE",
  "CAMBIO_ESTADO_RAMA",
  "RECORDATORIO_SEGUIMIENTO",
  "MENSAJE_RECIBIDO",
  "EVALUACION_PENDIENTE",
  "RESULTADO_EVALUACION",
]);
export const notificacionEstadoSchema = z.enum(["Pendiente", "Entregada", "Leída", "Archivada", "Cancelada"]);
export const tipoOrigenSchema = z.enum(["Vacante", "Rama", "Chat", "Evaluacion"]);

export type NotificacionTipo = z.infer<typeof notificacionTipoSchema>;
export type NotificacionEstado = z.infer<typeof notificacionEstadoSchema>;
export type TipoOrigen = z.infer<typeof tipoOrigenSchema>;

/** The types each role can receive and configure. */
export const TIPOS_POR_ROL: Record<PersonaTipo, readonly NotificacionTipo[]> = {
  postulante: ["NUEVA_VACANTE", "CAMBIO_ESTADO_RAMA", "RECORDATORIO_SEGUIMIENTO", "MENSAJE_RECIBIDO", "EVALUACION_PENDIENTE", "RESULTADO_EVALUACION"],
  recruiter: ["CAMBIO_ESTADO_RAMA", "RECORDATORIO_SEGUIMIENTO", "MENSAJE_RECIBIDO", "EVALUACION_PENDIENTE", "RESULTADO_EVALUACION"],
  administrador: [],
};

/** A type the role cannot turn off. */
export function esObligatoria(rol: PersonaTipo, tipo: NotificacionTipo): boolean {
  return rol === "recruiter" && tipo === "RECORDATORIO_SEGUIMIENTO";
}

export const notificacionSchema = z.object({
  id: z.uuid(),
  tipo: notificacionTipoSchema,
  titulo: z.string().min(1),
  mensaje: z.string().min(1),
  fechaEmision: z.iso.datetime(),
  fechaLectura: z.iso.datetime().nullable(),
  estado: notificacionEstadoSchema,
  tipoOrigen: tipoOrigenSchema,
  idOrigen: z.uuid(),
});

export const notificacionVistaSchema = z.enum(["todas", "no-leidas", "archivadas"]);

/** `antesDe` is the id of the last item already shown. */
export const listarNotificacionesQuerySchema = z.object({
  vista: notificacionVistaSchema.default("todas"),
  tipo: notificacionTipoSchema.optional(),
  antesDe: z.uuid().optional(),
  limite: z.coerce.number().int().min(1).max(50).default(20),
});

export const notificacionListadoSchema = z.object({
  items: z.array(notificacionSchema),
  siguiente: z.uuid().nullable(),
});

export const noLeidasSchema = z.object({ noLeidas: z.number().int().nonnegative() });

export const aperturaNotificacionSchema = z.object({ notificacion: notificacionSchema, accesible: z.boolean() });

export const preferenciaNotificacionSchema = z.object({
  tipo: notificacionTipoSchema,
  habilitada: z.boolean(),
  recibirEmail: z.boolean(),
  obligatoria: z.boolean(),
});

export const guardarPreferenciasSchema = z
  .array(preferenciaNotificacionSchema.omit({ obligatoria: true }))
  .min(1)
  .refine((preferencias) => new Set(preferencias.map((preferencia) => preferencia.tipo)).size === preferencias.length, "Cada tipo puede aparecer una sola vez");

export type Notificacion = z.infer<typeof notificacionSchema>;
export type NotificacionVista = z.infer<typeof notificacionVistaSchema>;
export type ListarNotificacionesQuery = z.infer<typeof listarNotificacionesQuerySchema>;
export type NotificacionListado = z.infer<typeof notificacionListadoSchema>;
export type NoLeidas = z.infer<typeof noLeidasSchema>;
export type AperturaNotificacion = z.infer<typeof aperturaNotificacionSchema>;
export type PreferenciaNotificacion = z.infer<typeof preferenciaNotificacionSchema>;
export type GuardarPreferenciasInput = z.infer<typeof guardarPreferenciasSchema>;
