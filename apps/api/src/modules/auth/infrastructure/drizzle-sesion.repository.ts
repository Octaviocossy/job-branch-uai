import { Inject, Injectable } from "@nestjs/common";
import { and, eq, gt } from "drizzle-orm";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/database.module";
import type { DbClient } from "../../../database/db-client";
import { sesiones, sessionAudit, usuarios } from "../../../database/schema/index";
import { Sesion } from "../domain/sesion";
import type { IntentoFallido, NuevaSesion, SesionRepository } from "../domain/sesion.repository";

type SesionRow = typeof sesiones.$inferSelect;

function toDomain(row: SesionRow): Sesion {
  return new Sesion(row.id, row.usuarioId, row.tokenJWT, row.fechaEmision, row.fechaExpiracion);
}

@Injectable()
export class DrizzleSesionRepository implements SesionRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async crear(nueva: NuevaSesion): Promise<Sesion> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx.insert(sesiones).values(nueva).returning();

      if (!row) {
        throw new Error("Failed to create sesion");
      }

      await this.registrarAcceso(tx, "LOGIN", row);

      return toDomain(row);
    });
  }

  async buscarPorToken(tokenJWT: string): Promise<Sesion | null> {
    const [row] = await this.db.select().from(sesiones).where(eq(sesiones.tokenJWT, tokenJWT));

    return row ? toDomain(row) : null;
  }

  async buscarPorId(id: string): Promise<Sesion | null> {
    const [row] = await this.db.select().from(sesiones).where(eq(sesiones.id, id));

    return row ? toDomain(row) : null;
  }

  async guardar(sesion: Sesion): Promise<void> {
    await this.db.transaction(async (tx) => {
      // Two logouts of one Sesion at once: the second finds it already ended, and only one is recorded.
      const [cerrada] = await tx
        .update(sesiones)
        .set({ fechaExpiracion: sesion.fechaExpiracion })
        .where(and(eq(sesiones.id, sesion.id), gt(sesiones.fechaExpiracion, sesion.fechaExpiracion)))
        .returning();

      if (cerrada) {
        await this.registrarAcceso(tx, "LOGOUT", cerrada);
      }
    });
  }

  async registrarIntentoFallido({ usuarioId, email }: IntentoFallido): Promise<void> {
    await this.db.insert(sessionAudit).values({ usuarioId, email, action: "LOGIN_FAILED" });
  }

  private async registrarAcceso(tx: DbClient, action: "LOGIN" | "LOGOUT", { id, usuarioId }: SesionRow): Promise<void> {
    const [usuario] = await tx.select({ email: usuarios.email }).from(usuarios).where(eq(usuarios.id, usuarioId));

    await tx.insert(sessionAudit).values({ usuarioId, email: usuario?.email ?? "", action, sesionId: id });
  }
}
