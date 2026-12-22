import "reflect-metadata";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module";
import type { Env } from "./config/env.validation";
import { uploadsDir } from "./shared/uploads/uploads-dir";
import { CorsIoAdapter } from "./shared/ws/cors-io.adapter";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const configService = app.get(ConfigService<Env, true>);

  app.useStaticAssets(uploadsDir(), {
    prefix: "/uploads/",
  });

  const origin = configService.get("CORS_ORIGIN", { infer: true });

  app.enableCors({ origin, credentials: true });
  app.useWebSocketAdapter(new CorsIoAdapter(app, origin));

  await app.listen(configService.get("PORT", { infer: true }));
}

bootstrap();
