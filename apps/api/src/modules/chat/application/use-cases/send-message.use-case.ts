import { Inject, Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import type { Message, SendMessageInput } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import {
  CHAT_REPOSITORY,
  type ChatRepository,
} from "../../domain/chat.repository";
import {
  MENSAJE_ENVIADO_EVENT,
  type MensajeEnviadoEvent,
} from "../../domain/events/mensaje-enviado.event";

export interface UploadedChatAttachment {
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

@Injectable()
export class SendMessageUseCase {
  constructor(
    @Inject(CHAT_REPOSITORY)
    private readonly chatRepository: ChatRepository,
    private readonly logger: AppLogger,
    private readonly eventEmitter: EventEmitter2,
  ) {
    this.logger.setContext(SendMessageUseCase.name);
  }

  async execute(
    applicationId: string,
    userId: string,
    input: SendMessageInput,
    attachment?: UploadedChatAttachment,
  ): Promise<Message | null> {
    const normalizedContent =
      input.contenido?.trim() ||
      (attachment ? `Adjunto: ${attachment.originalName}` : "");

    this.logger.debug(
      `Sending message applicationId=${applicationId} userId=${userId} hasAttachment=${Boolean(attachment)}`,
    );

    const result = await this.chatRepository.sendMessage(
      applicationId,
      userId,
      {
        ...input,
        contenido: normalizedContent,
      },
    );

    if (!result) {
      return null;
    }

    const { message, destinatarioId } = result;
    this.logger.log(`Message created id=${message.id}`);

    if (destinatarioId) {
      // Emit AFTER persistence succeeds — never before (see §7).
      this.eventEmitter.emit(MENSAJE_ENVIADO_EVENT, {
        mensajeId: message.id,
        ramaId: applicationId,
        autorId: userId,
        destinatarioId,
      } satisfies MensajeEnviadoEvent);
    }

    return message;
  }
}
