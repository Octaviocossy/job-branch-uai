import { Inject, Injectable } from "@nestjs/common";
import type { Message, SendMessageInput } from "@repo/models";
import { and, asc, eq, isNull, ne, or } from "drizzle-orm";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/database.module";
import { applications, chatAudit, conversaciones, mensajes } from "../../../database/schema/index";
import type { ChatRepository, SendMessageResult } from "../domain/chat.repository";

@Injectable()
export class DrizzleChatRepository implements ChatRepository {
  constructor(
    @Inject(DRIZZLE)
    private readonly db: Database,
  ) {}

  async isParty(applicationId: string, userId: string): Promise<boolean> {
    return (await this.findParties(this.db, applicationId, userId)) !== undefined;
  }

  async listMessages(applicationId: string, userId: string): Promise<Message[] | null> {
    if (!(await this.isParty(applicationId, userId))) {
      return null;
    }

    return this.db.transaction(async (tx) => {
      const [conversacion] = await tx.select().from(conversaciones).where(eq(conversaciones.applicationId, applicationId));

      if (!conversacion) {
        return [];
      }

      // Marca como leídos los mensajes recibidos de la otra parte que aún no tienen `leidoAt`
      const marked = await tx
        .update(mensajes)
        .set({ leidoAt: new Date() })
        .where(and(eq(mensajes.conversacionId, conversacion.id), ne(mensajes.usuarioId, userId), isNull(mensajes.leidoAt)))
        .returning({ id: mensajes.id, usuarioId: mensajes.usuarioId });

      if (marked.length > 0) {
        await tx.insert(chatAudit).values({
          branchId: applicationId,
          conversationId: conversacion.id,
          messageId: marked[0]?.id,
          actorUserId: userId,
          recipientUserId: null,
          action: "MESSAGES_MARKED_READ",
          messageCount: marked.length,
        });
      }

      const rows = await tx.select().from(mensajes).where(eq(mensajes.conversacionId, conversacion.id)).orderBy(asc(mensajes.createdAt));

      return rows.map((row) => this.toMessage(row));
    });
  }

  async sendMessage(applicationId: string, userId: string, input: SendMessageInput): Promise<SendMessageResult | null> {
    return this.db.transaction(async (tx) => {
      const partes = await this.findParties(tx, applicationId, userId);

      if (!partes) {
        return null;
      }

      let [conversacion] = await tx.select().from(conversaciones).where(eq(conversaciones.applicationId, applicationId));

      if (!conversacion) {
        [conversacion] = await tx
          .insert(conversaciones)
          .values({
            applicationId,
          })
          .returning();
      }

      if (!conversacion) {
        throw new Error(`Failed to create conversation for application ${applicationId}`);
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
        throw new Error(`Failed to create message for application ${applicationId}`);
      }

      const destinatarioId = partes.usuarioId === userId ? partes.recruiterUsuarioId : partes.usuarioId;
      await tx.insert(chatAudit).values({
        branchId: applicationId,
        conversationId: conversacion.id,
        messageId: created.id,
        actorUserId: userId,
        recipientUserId: destinatarioId,
        action: "MESSAGE_SENT",
        messageCount: 1,
      });

      return {
        message: this.toMessage(created),
        destinatarioId,
      };
    });
  }

  /** The two parties of the Application, or undefined when the user is neither. */
  private async findParties(db: Pick<Database, "select">, applicationId: string, userId: string) {
    const [application] = await db
      .select({ usuarioId: applications.usuarioId, recruiterUsuarioId: applications.recruiterUsuarioId })
      .from(applications)
      .where(and(eq(applications.id, applicationId), or(eq(applications.usuarioId, userId), eq(applications.recruiterUsuarioId, userId))));

    return application;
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
