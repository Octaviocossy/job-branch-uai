import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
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
import { uploadsDir } from "../../../shared/uploads/uploads-dir";
import { JwtAuthGuard } from "../../../shared/auth/jwt-auth.guard";
import { ListMessagesUseCase } from "../application/use-cases/list-messages.use-case";
import { SendMessageUseCase } from "../application/use-cases/send-message.use-case";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_EXTS = new Set([
  ".pdf",
  ".docx",
  ".zip",
  ".rar",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
]);

interface UploadedChatFile {
  originalname: string;
  size: number;
  buffer: Buffer;
}

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("chat")
export class ChatController {
  constructor(
    private readonly listMessagesUseCase: ListMessagesUseCase,
    private readonly sendMessageUseCase: SendMessageUseCase,
  ) {}

  @Get(":applicationId/messages")
  @RequiereAccion("chat.list")
  async listMessages(
    @CurrentUser() user: JwtPayload,
    @Param("applicationId") applicationId: string,
  ) {
    const messages = await this.listMessagesUseCase.execute(
      applicationId,
      user.sub,
    );

    if (messages === null) {
      throw new NotFoundException(`Application ${applicationId} not found`);
    }

    return messages;
  }

  @Post(":applicationId/messages")
  @RequiereAccion("chat.send")
  @UseInterceptors(FileInterceptor("file"))
  async sendMessage(
    @CurrentUser() user: JwtPayload,
    @Param("applicationId") applicationId: string,
    @Body(new ZodValidationPipe(sendMessageSchema))
    body: SendMessageInput,
    @UploadedFile() file?: UploadedChatFile,
  ) {
    let contenido = body.contenido?.trim() ?? "";

    if (file) {
      const ext = extname(file.originalname).toLowerCase();

      if (!ALLOWED_EXTS.has(ext)) {
        throw new BadRequestException("Formato de archivo no permitido.");
      }

      if (file.size > MAX_FILE_SIZE) {
        throw new BadRequestException("El archivo supera el límite de 10 MB.");
      }

      const uploadDir = join(uploadsDir(), "chat");
      if (!existsSync(uploadDir)) {
        mkdirSync(uploadDir, { recursive: true });
      }

      const safeName = `${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
      const fullPath = join(uploadDir, safeName);
      writeFileSync(fullPath, file.buffer);

      const userCaption = contenido.startsWith("Adjunto: ") ? "" : contenido;
      const fileRef = `/uploads/chat/${safeName}`;

      contenido = userCaption
        ? `${userCaption}\n[Archivo: ${file.originalname}](${fileRef})`
        : `[Archivo: ${file.originalname}](${fileRef})`;
    }

    if (!contenido) {
      throw new BadRequestException("El mensaje no puede estar vacío.");
    }

    const message = await this.sendMessageUseCase.execute(
      applicationId,
      user.sub,
      { ...body, contenido },
    );

    if (!message) {
      throw new NotFoundException(`Application ${applicationId} not found`);
    }

    return message;
  }
}
