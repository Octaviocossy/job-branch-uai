import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { type SendMessageInput, sendMessageSchema } from "@repo/models";
import { RequiereAccion } from "../../../common/decorators/requiere-accion.decorator";
import { PermissionsGuard } from "../../../common/guards/permissions.guard";
import { ZodValidationPipe } from "../../../common/pipes/zod-validation.pipe";
import { CurrentUser } from "../../../shared/auth/current-user.decorator";
import type { JwtPayload } from "../../../shared/auth/jwt.service";
import { JwtAuthGuard } from "../../../shared/auth/jwt-auth.guard";
import { GetAttachmentUseCase } from "../application/use-cases/get-attachment.use-case";
import { ListMessagesUseCase } from "../application/use-cases/list-messages.use-case";
import { type ChatAttachmentUpload, SendMessageUseCase } from "../application/use-cases/send-message.use-case";
import { allowedExtension, MAX_ATTACHMENT_BYTES } from "../domain/chat-attachment";

interface UploadedChatFile {
  originalname: string;
  buffer: Buffer;
}

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("chat")
export class ChatController {
  constructor(
    private readonly listMessagesUseCase: ListMessagesUseCase,
    private readonly sendMessageUseCase: SendMessageUseCase,
    private readonly getAttachmentUseCase: GetAttachmentUseCase,
  ) {}

  @Get(":applicationId/messages")
  @RequiereAccion("chat.list")
  async listMessages(@CurrentUser() user: JwtPayload, @Param("applicationId", ParseUUIDPipe) applicationId: string) {
    const messages = await this.listMessagesUseCase.execute(applicationId, user.sub);

    if (messages === null) {
      throw new NotFoundException(`Application ${applicationId} not found`);
    }

    return messages;
  }

  @Post(":applicationId/messages")
  @RequiereAccion("chat.send")
  // Busboy also cuts a file whose size equals the limit, and exactly 10 MB is allowed.
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_ATTACHMENT_BYTES + 1 } }))
  async sendMessage(
    @CurrentUser() user: JwtPayload,
    @Param("applicationId", ParseUUIDPipe) applicationId: string,
    @Body(new ZodValidationPipe(sendMessageSchema))
    body: SendMessageInput,
    @UploadedFile() file?: UploadedChatFile,
  ) {
    const message = await this.sendMessageUseCase.execute(applicationId, user.sub, body, file && this.toUpload(file));

    if (!message) {
      throw new NotFoundException(`Application ${applicationId} not found`);
    }

    return message;
  }

  @Get(":applicationId/attachments/:fileName")
  @RequiereAccion("chat.viewAttachment")
  async getAttachment(@CurrentUser() user: JwtPayload, @Param("applicationId", ParseUUIDPipe) applicationId: string, @Param("fileName") fileName: string): Promise<StreamableFile> {
    const attachment = await this.getAttachmentUseCase.execute(applicationId, user.sub, fileName);

    if (!attachment) {
      throw new NotFoundException("Attachment not found");
    }

    return new StreamableFile(attachment.content, { type: attachment.contentType, disposition: "attachment" });
  }

  private toUpload(file: UploadedChatFile): ChatAttachmentUpload {
    const extension = allowedExtension(file.originalname);

    if (!extension) {
      throw new BadRequestException("Formato de archivo no permitido.");
    }

    return { originalName: file.originalname, extension, content: file.buffer };
  }
}
