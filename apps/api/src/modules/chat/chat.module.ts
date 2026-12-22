import { join } from "node:path";
import { Module } from "@nestjs/common";
import { uploadsDir } from "../../shared/uploads/uploads-dir";
import { GetAttachmentUseCase } from "./application/use-cases/get-attachment.use-case";
import { ListMessagesUseCase } from "./application/use-cases/list-messages.use-case";
import { SendMessageUseCase } from "./application/use-cases/send-message.use-case";
import { ATTACHMENT_STORAGE } from "./domain/attachment-storage";
import { CHAT_REPOSITORY } from "./domain/chat.repository";
import { DrizzleChatRepository } from "./infrastructure/drizzle-chat.repository";
import { FsAttachmentStorage } from "./infrastructure/fs-attachment-storage";
import { ChatController } from "./presentation/chat.controller";

@Module({
  controllers: [ChatController],
  providers: [
    ListMessagesUseCase,
    SendMessageUseCase,
    GetAttachmentUseCase,
    {
      provide: CHAT_REPOSITORY,
      useClass: DrizzleChatRepository,
    },
    {
      provide: ATTACHMENT_STORAGE,
      useFactory: () => new FsAttachmentStorage(join(uploadsDir(), "chat")),
    },
  ],
})
export class ChatModule {}
