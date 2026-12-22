import { z } from "zod";

export const cvVersionEstadoSchema = z.enum(["borrador", "disponible", "seleccionado_salida", "archivado"]);

export const cvVersionRendimientoSchema = z.object({
  applications: z.number().int().nonnegative(),
  interviews: z.number().int().nonnegative(),
});

export const cartaPresentacionSchema = z.string().trim().min(1).max(5000, "La carta admite hasta 5000 caracteres");

export const cvVersionSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1, "Ingresá un nombre"),
  focus: z.string().min(1, "Ingresá el enfoque"),
  tags: z.array(z.string()),
  esPerfilSalida: z.boolean(),
  estado: cvVersionEstadoSchema,
  tamanioBytes: z.number().int().positive(),
  createdAt: z.iso.date(),
  rendimiento: cvVersionRendimientoSchema,
  snapshotVacanteId: z.uuid().nullable(),
  /** The name of the stored file; null while the version has none. */
  archivoNombre: z.string().min(1).nullable(),
  cartaPresentacion: z.string().min(1).nullable(),
});

export const createCvVersionSchema = cvVersionSchema.omit({ id: true, createdAt: true, rendimiento: true });

export const createCvVersionRequestSchema = z.object({
  name: z.string().min(1, "Ingresá un nombre"),
  focus: z.string().min(1, "Ingresá el enfoque"),
  tags: z.array(z.string()).optional(),
  cartaPresentacion: cartaPresentacionSchema.optional(),
});

/** `PATCH /cv-versions/:id`. `cartaPresentacion: null` removes the letter; an absent key leaves it. */
export const updateCvVersionSchema = z
  .object({
    name: z.string().trim().min(1, "Ingresá un nombre"),
    focus: z.string().trim().min(1, "Ingresá el enfoque"),
    tags: z.array(z.string()),
    cartaPresentacion: cartaPresentacionSchema.nullable(),
  })
  .partial()
  .refine((input) => Object.keys(input).length > 0, { message: "At least one field is required" });

export type CvVersionEstado = z.infer<typeof cvVersionEstadoSchema>;
export type CvVersionRendimiento = z.infer<typeof cvVersionRendimientoSchema>;
export type CvVersion = z.infer<typeof cvVersionSchema>;
export type CreateCvVersionInput = z.infer<typeof createCvVersionSchema>;
export type CreateCvVersionRequest = z.infer<typeof createCvVersionRequestSchema>;
export type UpdateCvVersionInput = z.infer<typeof updateCvVersionSchema>;
