import { Injectable, type OnApplicationBootstrap } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { ExpirarVacantesUseCase } from "../use-cases/expirar-vacantes.use-case";

/** Records expiries after midnight, and at boot for the nights the server was off. Readers never wait for it. */
@Injectable()
export class ExpirarVacantesJob implements OnApplicationBootstrap {
  constructor(
    private readonly expirarVacantes: ExpirarVacantesUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ExpirarVacantesJob.name);
  }

  async onApplicationBootstrap(): Promise<void> {
    await this.ejecutar();
  }

  @Cron("5 0 * * *", { timeZone: "America/Argentina/Buenos_Aires" })
  async ejecutar(): Promise<void> {
    try {
      await this.expirarVacantes.execute();
    } catch (error) {
      this.logger.error("Failed to expire vacantes", error);
    }
  }
}
