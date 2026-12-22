import { Injectable } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { GenerarRecordatoriosDiariosUseCase } from "../use-cases/generar-recordatorios-diarios.use-case";

@Injectable()
export class RecordatoriosJob {
  constructor(
    private readonly generarRecordatorios: GenerarRecordatoriosDiariosUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(RecordatoriosJob.name);
  }

  @Cron("0 8 * * *", { timeZone: "America/Argentina/Buenos_Aires" })
  async ejecutar(): Promise<void> {
    try {
      await this.generarRecordatorios.execute();
    } catch (error) {
      this.logger.error("Failed to generate the daily reminders", error);
    }
  }
}
