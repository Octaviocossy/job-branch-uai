import { z } from "zod";
import { tecnologiasRequeridasSchema, tecnologiasSchema } from "./tecnologia.schema";

export const modalidadSchema = z.enum(["Remoto", "Híbrido", "Presencial"]);
export const senioritySchema = z.enum(["Junior", "Semi Senior", "Senior"]);
export const vacanteEstadoSchema = z.enum(["Borrador", "Publicada", "Pausada", "Vencida", "Cerrada"]);

/**
 * `recruiterUsuarioId` and `estado` are both null for an external vacancy — one a Postulante typed while creating an
 * Application — and both set for one a Recruiter publishes in JobBranch.
 */
export const vacanteSchema = z.object({
  id: z.uuid(),
  titulo: z.string().min(1),
  descripcion: z.string(),
  tecnologiasRequeridas: z.array(z.string()),
  rangoSalarial: z.string().min(1),
  empresaId: z.uuid().nullable(),
  recruiterUsuarioId: z.uuid().nullable(),
  estado: vacanteEstadoSchema.nullable(),
  modalidad: modalidadSchema.nullable(),
  seniority: senioritySchema.nullable(),
  fechaPublicacion: z.iso.datetime().nullable(),
  fechaVencimiento: z.iso.date().nullable(),
  fechaCierre: z.iso.datetime().nullable(),
});

const tituloSchema = z.string().trim().min(1, "Ingresá un título").max(120, "El título admite hasta 120 caracteres");
const empresaSchema = z.string().trim().max(120, "La empresa admite hasta 120 caracteres");
const descripcionSchema = z.string().trim().max(5000, "La descripción admite hasta 5000 caracteres");

/** A draft only needs a title. */
export const guardarBorradorSchema = z.object({
  titulo: tituloSchema,
  empresa: empresaSchema.optional(),
  descripcion: descripcionSchema.optional(),
  tecnologias: tecnologiasSchema.optional(),
  modalidad: modalidadSchema.nullish(),
  seniority: senioritySchema.nullish(),
  fechaVencimiento: z.iso.date("Ingresá una fecha válida").nullish(),
});

/** Publishing needs every field. That the expiry date is in the future is checked by the API, which owns the clock. */
export const publicarVacanteSchema = z.object({
  titulo: tituloSchema,
  empresa: empresaSchema.min(1, "Ingresá la empresa"),
  descripcion: descripcionSchema.min(1, "Ingresá una descripción"),
  tecnologias: tecnologiasRequeridasSchema,
  modalidad: z.enum(modalidadSchema.options, "Elegí una modalidad"),
  seniority: z.enum(senioritySchema.options, "Elegí un seniority"),
  fechaVencimiento: z.iso.date("Ingresá la fecha de vencimiento"),
});

export const guardarVacanteSchema = z.discriminatedUnion("publicar", [
  guardarBorradorSchema.extend({ publicar: z.literal(false) }),
  publicarVacanteSchema.extend({ publicar: z.literal(true) }),
]);

export const renovarVacanteSchema = z.object({ fechaVencimiento: z.iso.date("Ingresá la nueva fecha de vencimiento") });
export const cerrarVacanteSchema = z.object({ confirmar: z.boolean().default(false) });
export const postularseSchema = z.object({ cvVersionId: z.uuid("Elegí una versión de CV") });
/** `POST /vacantes/:id/candidatos`: the Recruiter opens a branch for a Postulante on their own vacancy. */
export const agregarCandidatoSchema = z.object({ postulanteId: z.uuid("Elegí un candidato") });

/** What a vacancy is matched by; `tecnologias` travels as a comma-separated query parameter. */
export const criteriosQuerySchema = z.object({
  tecnologias: z
    .string()
    .default("")
    .transform((valor) => valor.split(",").filter(Boolean))
    .pipe(tecnologiasSchema),
  modalidad: modalidadSchema.optional(),
  seniority: senioritySchema.optional(),
});

export const cantidadSchema = z.object({ cantidad: z.number().int().nonnegative() });

export const miPublicacionSchema = vacanteSchema.extend({
  empresa: z.string().nullable(),
  ramas: z.number().int().nonnegative(),
  ramasActivas: z.number().int().nonnegative(),
});

export const misPublicacionesSchema = z.object({ items: z.array(miPublicacionSchema) });

/** `ramaPropiaId` is the caller's non-archived Application to this vacancy, when there is one. */
export const vacanteDetalleSchema = vacanteSchema.extend({
  empresa: z.string().nullable(),
  recruiterNombre: z.string(),
  admiteRamas: z.boolean(),
  ramaPropiaId: z.uuid().nullable(),
});

/** One row of the Vacantes screen. `ramaPropiaId` is the caller's non-archived Application to it, if any. */
export const vacantePublicadaSchema = vacanteSchema.extend({
  empresa: z.string().nullable(),
  recruiterNombre: z.string(),
  ramaPropiaId: z.uuid().nullable(),
});

export const vacantesPublicadasSchema = z.object({ items: z.array(vacantePublicadaSchema) });

export type Modalidad = z.infer<typeof modalidadSchema>;
export type Seniority = z.infer<typeof senioritySchema>;
export type VacanteEstado = z.infer<typeof vacanteEstadoSchema>;
export type Vacante = z.infer<typeof vacanteSchema>;
export type GuardarBorradorInput = z.infer<typeof guardarBorradorSchema>;
export type PublicarVacanteInput = z.infer<typeof publicarVacanteSchema>;
export type GuardarVacanteInput = z.infer<typeof guardarVacanteSchema>;
export type RenovarVacanteInput = z.infer<typeof renovarVacanteSchema>;
export type CerrarVacanteInput = z.infer<typeof cerrarVacanteSchema>;
export type PostularseInput = z.infer<typeof postularseSchema>;
export type AgregarCandidatoInput = z.infer<typeof agregarCandidatoSchema>;
export type CriteriosBusqueda = z.infer<typeof criteriosQuerySchema>;
export type Cantidad = z.infer<typeof cantidadSchema>;
export type MiPublicacion = z.infer<typeof miPublicacionSchema>;
export type MisPublicaciones = z.infer<typeof misPublicacionesSchema>;
export type VacanteDetalle = z.infer<typeof vacanteDetalleSchema>;
export type VacantePublicada = z.infer<typeof vacantePublicadaSchema>;
export type VacantesPublicadas = z.infer<typeof vacantesPublicadasSchema>;
