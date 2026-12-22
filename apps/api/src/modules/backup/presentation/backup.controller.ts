import { BadRequestException, Body, Controller, Get, InternalServerErrorException, Param, Post, UseGuards } from "@nestjs/common";
import { RequiereAccion } from "../../../common/decorators/requiere-accion.decorator";
import { PermissionsGuard } from "../../../common/guards/permissions.guard";
import { JwtAuthGuard } from "../../../shared/auth/jwt-auth.guard";
import { InvalidBackupError, RestoreFailedError } from "../domain/errors/backup.errors";
import { DrizzleBackupService } from "../infrastructure/drizzle-backup.service";

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("backup")
export class BackupController {
  constructor(private readonly backupService: DrizzleBackupService) {}

  @Get()
  @RequiereAccion("backup.list")
  list() {
    return this.backupService.listBackups();
  }

  @Post()
  @RequiereAccion("backup.create")
  async create(@Body() body?: { includeUploads?: boolean }) {
    return this.backupService.createBackup(body?.includeUploads ?? true);
  }

  @Get(":fileName/verify")
  @RequiereAccion("backup.verify")
  verify(@Param("fileName") fileName: string) {
    return this.backupService.verifyBackup(fileName);
  }

  @Post(":fileName/restore")
  @RequiereAccion("backup.restore")
  async restore(@Param("fileName") fileName: string) {
    try {
      return await this.backupService.restoreBackup(fileName);
    } catch (error) {
      if (error instanceof InvalidBackupError) {
        throw new BadRequestException(error.message);
      }

      // Never another error's message: Drizzle and PostgreSQL put row values in theirs.
      throw new InternalServerErrorException(new RestoreFailedError().message);
    }
  }
}
