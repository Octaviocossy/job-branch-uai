import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import { PermissionsGuard } from "../../../common/guards/permissions.guard";
import { JwtAuthGuard } from "../../../shared/auth/jwt-auth.guard";
import { DrizzleBackupService } from "../infrastructure/drizzle-backup.service";

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("backup")
export class BackupController {
  constructor(private readonly backupService: DrizzleBackupService) {}

  @Get()
  list() {
    return this.backupService.listBackups();
  }

  @Post()
  async create(@Body() body?: { includeUploads?: boolean }) {
    return this.backupService.createBackup(body?.includeUploads ?? true);
  }

  @Get(":fileName/verify")
  verify(@Param("fileName") fileName: string) {
    return this.backupService.verifyBackup(fileName);
  }

  @Post(":fileName/restore")
  async restore(@Param("fileName") fileName: string) {
    try {
      return await this.backupService.restoreBackup(fileName);
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : "Error al restaurar respaldo.",
      );
    }
  }
}
