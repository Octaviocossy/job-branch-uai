import { Inject, Injectable } from "@nestjs/common";
import type { PersonaTipo, PreferenciaNotificacion } from "@repo/models";
import { eq, sql } from "drizzle-orm";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/database.module";
import { personas, preferenciasNotificacion } from "../../../database/schema/index";
import type { PreferenciaRepository } from "../domain/preferencia.repository";

@Injectable()
export class DrizzlePreferenciaRepository implements PreferenciaRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async buscarRol(usuarioId: string): Promise<PersonaTipo | null> {
    const [persona] = await this.db.select({ tipo: personas.tipo }).from(personas).where(eq(personas.usuarioId, usuarioId));

    return persona?.tipo ?? null;
  }

  async listar(usuarioId: string): Promise<PreferenciaNotificacion[]> {
    const { tipo, habilitada, recibirEmail, obligatoria } = preferenciasNotificacion;

    return this.db.select({ tipo, habilitada, recibirEmail, obligatoria }).from(preferenciasNotificacion).where(eq(preferenciasNotificacion.usuarioId, usuarioId));
  }

  async guardar(usuarioId: string, preferencias: readonly PreferenciaNotificacion[]): Promise<void> {
    if (preferencias.length === 0) {
      return;
    }

    await this.db
      .insert(preferenciasNotificacion)
      .values(preferencias.map((preferencia) => ({ ...preferencia, usuarioId })))
      .onConflictDoUpdate({
        target: [preferenciasNotificacion.usuarioId, preferenciasNotificacion.tipo],
        set: { habilitada: sql`excluded.habilitada`, recibirEmail: sql`excluded.recibir_email`, obligatoria: sql`excluded.obligatoria` },
      });
  }
}
