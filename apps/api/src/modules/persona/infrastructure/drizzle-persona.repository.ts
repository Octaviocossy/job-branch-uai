import { Inject, Injectable } from "@nestjs/common";
import type { CreatePersonaInput, Persona, PostulanteConPerfil, RecruiterResponsable } from "@repo/models";
import { and, asc, eq } from "drizzle-orm";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/database.module";
import { cvVersions, personaComponentes, personas, usuarios } from "../../../database/schema/index";
import type { PersonaRepository } from "../domain/persona.repository";

type PersonaRow = typeof personas.$inferSelect;

function toRecruiter({ linkedin, ...cuenta }: { usuarioId: string; nombre: string; email: string; linkedin: string | null }): RecruiterResponsable {
  return linkedin ? { ...cuenta, linkedin } : cuenta;
}

/**
 * Inserts a Persona and the roots it holds through `db`. Run it inside a transaction so a Persona never exists
 * without roots (invariant 12) — `create` does, and so does the seed.
 */
export async function insertarPersonaConRaices(db: Pick<Database, "insert">, input: CreatePersonaInput, raices: readonly string[]): Promise<PersonaRow> {
  const [row] = await db.insert(personas).values(toRow(input)).returning();

  if (!row) {
    throw new Error("Failed to create persona");
  }

  await db.insert(personaComponentes).values(raices.map((componenteId) => ({ personaId: row.id, componenteId })));

  return row;
}

function toRow(input: CreatePersonaInput): typeof personas.$inferInsert {
  const base = {
    usuarioId: input.usuarioId,
    tipo: input.tipo,
    puestoCorporativo: input.puestoCorporativo,
    perNombre: null,
    perApellido: null,
    fechaContratacion: null,
    linkedin: null,
    habilidadesMaster: [],
  };

  switch (input.tipo) {
    case "recruiter":
      return { ...base, perNombre: input.perNombre, perApellido: input.perApellido, fechaContratacion: input.fechaContratacion, linkedin: input.linkedin };
    case "postulante":
      return { ...base, habilidadesMaster: input.habilidadesMaster };
    case "administrador":
      return base;
  }
}

@Injectable()
export class DrizzlePersonaRepository implements PersonaRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async create(input: CreatePersonaInput, raices: readonly string[]): Promise<Persona> {
    return this.db.transaction(async (tx) => this.toDomain(await insertarPersonaConRaices(tx, input, raices)));
  }

  async findByUsuarioId(usuarioId: string): Promise<Persona | null> {
    const [row] = await this.db.select().from(personas).where(eq(personas.usuarioId, usuarioId));

    return row ? this.toDomain(row) : null;
  }

  async listarPostulantesConPerfil(): Promise<PostulanteConPerfil[]> {
    const rows = await this.db
      .select({ usuarioId: personas.usuarioId, nombre: usuarios.nombreCompleto, perfil: cvVersions.name, enfoque: cvVersions.focus, tecnologias: cvVersions.tags })
      .from(personas)
      .innerJoin(usuarios, eq(personas.usuarioId, usuarios.id))
      .innerJoin(cvVersions, and(eq(cvVersions.usuarioId, personas.usuarioId), eq(cvVersions.esPerfilSalida, true)))
      .where(eq(personas.tipo, "postulante"))
      .orderBy(asc(usuarios.nombreCompleto));

    return rows.map(({ usuarioId, nombre, perfil, enfoque, tecnologias }) => ({ usuarioId, nombre, perfil: { nombre: perfil, enfoque, tecnologias } }));
  }

  async listarRecruiters(): Promise<RecruiterResponsable[]> {
    const rows = await this.recruiterQuery().where(eq(personas.tipo, "recruiter")).orderBy(asc(usuarios.nombreCompleto));

    return rows.map(toRecruiter);
  }

  async buscarRecruiter(usuarioId: string): Promise<RecruiterResponsable | null> {
    const [row] = await this.recruiterQuery().where(and(eq(personas.usuarioId, usuarioId), eq(personas.tipo, "recruiter")));

    return row ? toRecruiter(row) : null;
  }

  async actualizarLinkedin(usuarioId: string, linkedin: string | null): Promise<RecruiterResponsable | null> {
    await this.db
      .update(personas)
      .set({ linkedin })
      .where(and(eq(personas.usuarioId, usuarioId), eq(personas.tipo, "recruiter")));

    return this.buscarRecruiter(usuarioId);
  }

  private recruiterQuery() {
    return this.db
      .select({ usuarioId: personas.usuarioId, nombre: usuarios.nombreCompleto, email: usuarios.email, linkedin: personas.linkedin })
      .from(personas)
      .innerJoin(usuarios, eq(personas.usuarioId, usuarios.id));
  }

  private toDomain(row: PersonaRow): Persona {
    const base = { id: row.id, usuarioId: row.usuarioId, puestoCorporativo: row.puestoCorporativo };

    switch (row.tipo) {
      case "recruiter":
        return {
          ...base,
          tipo: "recruiter",
          perNombre: row.perNombre ?? "",
          perApellido: row.perApellido ?? "",
          fechaContratacion: row.fechaContratacion ?? "",
          linkedin: row.linkedin,
        };
      case "postulante":
        return { ...base, tipo: "postulante", habilidadesMaster: row.habilidadesMaster };
      case "administrador":
        return { ...base, tipo: "administrador" };
    }
  }
}
