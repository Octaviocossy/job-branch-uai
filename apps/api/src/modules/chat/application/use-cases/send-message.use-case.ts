import { Inject, Injectable } from "@nestjs/common";
import type { Message, SendMessageInput } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { ATTACHMENT_STORAGE, type AttachmentStorage } from "../../domain/attachment-storage";
import { CHAT_REPOSITORY, type ChatRepository } from "../../domain/chat.repository";

export interface ChatAttachmentUpload {
  originalName: string;
  /** From `allowedExtension`. */
  extension: string;
  content: Buffer;
}

@Injectable()
export class SendMessageUseCase {
  constructor(
    @Inject(CHAT_REPOSITORY)
    private readonly chatRepository: ChatRepository,
    @Inject(ATTACHMENT_STORAGE)
    private readonly attachmentStorage: AttachmentStorage,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(SendMessageUseCase.name);
  }

  /** Null when the caller is not a party of the Application; then nothing is stored. */
  async execute(applicationId: string, userId: string, input: SendMessageInput, attachment?: ChatAttachmentUpload): Promise<Message | null> {
    this.logger.debug(`Sending message applicationId=${applicationId} userId=${userId} hasAttachment=${Boolean(attachment)}`);

    const message = attachment
      ? await this.sendWithAttachment(applicationId, userId, input, attachment)
      : await this.chatRepository.sendMessage(applicationId, userId, { ...input, contenido: input.contenido.trim() });

    if (message) {
      this.logger.log(`Message created id=${message.id}`);
    }

    return message;
  }

  private async sendWithAttachment(applicationId: string, userId: string, input: SendMessageInput, attachment: ChatAttachmentUpload): Promise<Message | null> {
    if (!(await this.chatRepository.isParty(applicationId, userId))) {
      return null;
    }

    const fileName = await this.attachmentStorage.save(applicationId, attachment.extension, attachment.content);
    let message: Message | null = null;

    try {
      message = await this.chatRepository.sendMessage(applicationId, userId, {
        ...input,
        contenido: this.contentWithLink(input.contenido, attachment.originalName, `/chat/${applicationId}/attachments/${fileName}`),
      });
    } finally {
      // A file no message points to would stay on disk forever.
      if (!message) {
        await this.attachmentStorage.delete(applicationId, fileName);
      }
    }

    return message;
  }

  private contentWithLink(contenido: string, originalName: string, link: string): string {
    const texto = contenido.trim();
    // The web fills an empty message with "Adjunto: <name>", which the link already says.
    const epigrafe = texto.startsWith("Adjunto: ") ? "" : texto;
    const referencia = `[Archivo: ${originalName}](${link})`;

    return epigrafe ? `${epigrafe}\n${referencia}` : referencia;
  }
}
