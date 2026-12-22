import { z } from "zod";
import { linkedinUrlSchema, recruiterResponsableSchema } from "./application.schema";

export const personaTipoSchema = z.enum(["recruiter", "postulante", "administrador"]);

const personaBaseSchema = z.object({
  id: z.uuid(),
  usuarioId: z.uuid(),
  puestoCorporativo: z.string().nullable(),
});

// Named `personaRecruiterSchema`/`PersonaRecruiter` (not `recruiterSchema`/`Recruiter`) to avoid
// colliding with application.schema.ts's `Recruiter` (the Application's embedded recruiter-contact
// view-model, consumed by apps/api's branch repository) — the two `export *` barrel entries would
// otherwise be ambiguous.
export const personaRecruiterSchema = personaBaseSchema.extend({
  tipo: z.literal("recruiter"),
  perNombre: z.string().min(1),
  perApellido: z.string().min(1),
  fechaContratacion: z.iso.date(),
  /** Shown to the Postulante on the branches this Recruiter answers for; only its owner edits it. */
  linkedin: linkedinUrlSchema.nullable(),
});

export const postulanteSchema = personaBaseSchema.extend({
  tipo: z.literal("postulante"),
  habilidadesMaster: z.array(z.string()),
});

// The third Persona subtype (SPEC 18.10). Only the seed creates one: `registerRoleSchema` (auth.schema.ts)
// deliberately excludes it, so no registration can choose it (invariant 2).
export const administradorSchema = personaBaseSchema.extend({
  tipo: z.literal("administrador"),
});

export const personaSchema = z.discriminatedUnion("tipo", [personaRecruiterSchema, postulanteSchema, administradorSchema]);
export const createPersonaSchema = z.discriminatedUnion("tipo", [
  personaRecruiterSchema.omit({ id: true }),
  postulanteSchema.omit({ id: true }),
  administradorSchema.omit({ id: true }),
]);

/** `GET` and `PATCH /personas/me`: a Recruiter's own contact details. */
export const misDatosSchema = recruiterResponsableSchema;

/** `PATCH /personas/me`: the name and the email belong to the account, so only the LinkedIn changes; null clears it. */
export const actualizarMisDatosSchema = z.object({ linkedin: linkedinUrlSchema.nullable() });

/** `GET /recruiters`: who a branch can be assigned to. */
export const recruitersSchema = z.object({ items: z.array(recruiterResponsableSchema) });

/** What a Recruiter reads of a Postulante they can add to a vacancy: the Output Profile and no contact data. */
export const postulanteConPerfilSchema = z.object({
  usuarioId: z.uuid(),
  nombre: z.string().min(1),
  perfil: z.object({
    nombre: z.string(),
    enfoque: z.string(),
    tecnologias: z.array(z.string()),
  }),
});

export const postulantesConPerfilSchema = z.object({ items: z.array(postulanteConPerfilSchema) });

export type MisDatos = z.infer<typeof misDatosSchema>;
export type ActualizarMisDatosInput = z.infer<typeof actualizarMisDatosSchema>;
export type Recruiters = z.infer<typeof recruitersSchema>;
export type PostulanteConPerfil = z.infer<typeof postulanteConPerfilSchema>;
export type PostulantesConPerfil = z.infer<typeof postulantesConPerfilSchema>;
export type PersonaTipo = z.infer<typeof personaTipoSchema>;
export type PersonaRecruiter = z.infer<typeof personaRecruiterSchema>;
export type Postulante = z.infer<typeof postulanteSchema>;
export type Administrador = z.infer<typeof administradorSchema>;
export type Persona = z.infer<typeof personaSchema>;
export type CreatePersonaInput = z.infer<typeof createPersonaSchema>;
