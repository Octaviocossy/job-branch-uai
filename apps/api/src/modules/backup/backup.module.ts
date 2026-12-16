import { Module } from "@nestjs/common";
import { DrizzleBackupService } from "./infrastructure/drizzle-backup.service";
import { BackupController } from "./presentation/backup.controller";

@Module({
  controllers: [BackupController],
  providers: [DrizzleBackupService],
  exports: [DrizzleBackupService],
})
export class BackupModule {}
