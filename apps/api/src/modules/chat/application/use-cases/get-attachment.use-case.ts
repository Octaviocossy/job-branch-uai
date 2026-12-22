import { Inject, Injectable } from "@nestjs/common";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { ATTACHMENT_STORAGE, type AttachmentStorage } from "../../domain/attachment-storage";
import { CHAT_REPOSITORY, type ChatRepository } from "../../domain/chat.repository";
import { storedContentType } from "../../domain/chat-attachment";

export interface ChatAttachmentFile {
  content: Buffer;
  contentType: string;
}

@Injectable()
export class GetAttachmentUseCase {
  constructor(
    @Inject(CHAT_REPOSITORY)
    private readonly chatRepository: ChatRepository,
    @Inject(ATTACHMENT_STORAGE)
    private readonly attachmentStorage: AttachmentStorage,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(GetAttachmentUseCase.name);
  }

  /** Null for a name the storage never wrote, a caller who is not a party, and a missing file: the caller cannot tell them apart. */
  async execute(applicationId: string, userId: string, fileName: string): Promise<ChatAttachmentFile | null> {
    const contentType = storedContentType(fileName);

    if (!contentType || !(await this.chatRepository.isParty(applicationId, userId))) {
      this.logger.debug(`Attachment refused applicationId=${applicationId} userId=${userId}`);

      return null;
    }

    const content = await this.attachmentStorage.read(applicationId, fileName);

    return content ? { content, contentType } : null;
  }
}
