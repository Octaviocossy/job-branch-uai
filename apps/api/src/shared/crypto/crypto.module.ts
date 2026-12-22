import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "../../config/env.validation";
import { Cipher } from "./cipher";

@Global()
@Module({
  providers: [
    {
      provide: Cipher,
      inject: [ConfigService],
      useFactory: (configService: ConfigService<Env, true>) => Cipher.fromBase64(configService.get("ENCRYPTION_KEY", { infer: true })),
    },
  ],
  exports: [Cipher],
})
export class CryptoModule {}
