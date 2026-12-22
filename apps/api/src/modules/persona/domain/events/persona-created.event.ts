import type { PersonaTipo } from "@repo/models";

/** Event name for the in-process "a registered Usuario got its Persona" domain event: from here on its role is known. */
export const PERSONA_CREATED_EVENT = "persona.created";

/** Payload published with {@link PERSONA_CREATED_EVENT}. */
export interface PersonaCreatedEvent {
  usuarioId: string;
  tipo: PersonaTipo;
}
