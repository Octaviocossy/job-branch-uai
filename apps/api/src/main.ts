import "reflect-metadata";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import type { Env } from "./config/env.validation";
import { CorsIoAdapter } from "./shared/ws/cors-io.adapter";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService<Env, true>);

  const origin = configService.get("CORS_ORIGIN", { infer: true });

  app.enableCors({ origin, credentials: true });
  app.useWebSocketAdapter(new CorsIoAdapter(app, origin));

  await app.listen(configService.get("PORT", { infer: true }));
}

bootstrap();
