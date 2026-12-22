import { Inject, Injectable } from "@nestjs/common";
import type { Message, SendMessageInput } from "@repo/models";
import { and, asc, eq, isNull, ne, or } from "drizzle-orm";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/database.module";
import {
  applications,
  conversaciones,
  mensajes,
} from "../../../database/schema/index";
import type {
  ChatRepository,
  SendMessageResult,
} from "../domain/chat.repository";

@Injectable()
export class DrizzleChatRepository implements ChatRepository {
  constructor(
    @Inject(DRIZZLE)
    private readonly db: Database,
  ) {}

  async listMessages(
    applicationId: string,
    userId: string,
  ): Promise<Message[] | null> {
    const [application] = await this.db
      .select({ id: applications.id })
      .from(applications)
      .where(
        and(
          eq(applications.id, applicationId),
          or(
            eq(applications.usuarioId, userId),
            eq(applications.recruiterUsuarioId, userId),
          ),
        ),
      );

    if (!application) {
      return null;
    }

    const [conversacion] = await this.db
      .select()
      .from(conversaciones)
      .where(eq(conversaciones.applicationId, applicationId));

    if (!conversacion) {
      return [];
    }

    // Marca como leídos los mensajes recibidos de la otra parte que aún no tienen `leidoAt`
    await this.db
      .update(mensajes)
      .set({ leidoAt: new Date() })
      .where(
        and(
          eq(mensajes.conversacionId, conversacion.id),
          ne(mensajes.usuarioId, userId),
          isNull(mensajes.leidoAt),
        ),
      );

    const rows = await this.db
      .select()
      .from(mensajes)
      .where(eq(mensajes.conversacionId, conversacion.id))
      .orderBy(asc(mensajes.createdAt));

    return rows.map((row) => this.toMessage(row));
  }

  async sendMessage(
    applicationId: string,
    userId: string,
    input: SendMessageInput,
  ): Promise<SendMessageResult | null> {
    return this.db.transaction(async (tx) => {
      const [application] = await tx
        .select({
          usuarioId: applications.usuarioId,
          recruiterUsuarioId: applications.recruiterUsuarioId,
        })
        .from(applications)
        .where(
          and(
            eq(applications.id, applicationId),
            or(
              eq(applications.usuarioId, userId),
              eq(applications.recruiterUsuarioId, userId),
            ),
          ),
        );

      if (!application) {
        return null;
      }

      let [conversacion] = await tx
        .select()
        .from(conversaciones)
        .where(eq(conversaciones.applicationId, applicationId));

      if (!conversacion) {
        [conversacion] = await tx
          .insert(conversaciones)
          .values({
            applicationId,
          })
          .returning();
      }

      if (!conversacion) {
        throw new Error(
          `Failed to create conversation for application ${applicationId}`,
        );
      }

      const [created] = await tx
        .insert(mensajes)
        .values({
          conversacionId: conversacion.id,
          usuarioId: userId,
          contenido: input.contenido,
        })
        .returning();

      if (!created) {
        throw new Error(
          `Failed to create message for application ${applicationId}`,
        );
      }

      return {
        message: this.toMessage(created),
        destinatarioId:
          application.usuarioId === userId
            ? application.recruiterUsuarioId
            : application.usuarioId,
      };
    });
  }

  private toMessage(row: typeof mensajes.$inferSelect): Message {
    return {
      id: row.id,
      conversacionId: row.conversacionId,
      usuarioId: row.usuarioId,
      contenido: row.contenido,
      createdAt: row.createdAt,
      leidoAt: row.leidoAt,
    };
  }
}
