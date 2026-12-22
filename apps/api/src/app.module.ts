import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { ScheduleModule } from "@nestjs/schedule";
import { validateEnv } from "./config/env.validation";
import { DatabaseModule } from "./database/database.module";
import { AnalyticsModule } from "./modules/analytics/analytics.module";
import { AuditModule } from "./modules/audit/audit.module";
import { AuthModule } from "./modules/auth/auth.module";
import { BackupModule } from "./modules/backup/backup.module";
import { BranchesModule } from "./modules/branches/branches.module";
import { ChatModule } from "./modules/chat/chat.module";
import { CvVersionsModule } from "./modules/cv-versions/cv-versions.module";
import { EvaluacionesModule } from "./modules/evaluaciones/evaluaciones.module";
import { FollowupModule } from "./modules/followup/followup.module";
import { HealthModule } from "./modules/health/health.module";
import { NotificacionesModule } from "./modules/notificaciones/notificaciones.module";
import { PublicacionesModule } from "./modules/publicaciones/publicaciones.module";
import { SecurityModule } from "./modules/security/security.module";
import { UsersModule } from "./modules/users/users.module";
import { AuthSharedModule } from "./shared/auth/auth-shared.module";
import { CryptoModule } from "./shared/crypto/crypto.module";
import { LoggerModule } from "./shared/logger/logger.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    EventEmitterModule.forRoot(),
    ScheduleModule.forRoot(),
    LoggerModule,
    DatabaseModule,
    CryptoModule,
    AuthSharedModule,
    HealthModule,
    UsersModule,
    SecurityModule,
    AuditModule,
    AuthModule,
    BackupModule,
    CvVersionsModule,
    PublicacionesModule,
    EvaluacionesModule,
    BranchesModule,
    ChatModule,
    AnalyticsModule,
    FollowupModule,
    NotificacionesModule,
  ],
})
export class AppModule {}
