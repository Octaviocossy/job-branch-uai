import { Injectable } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { EnviarEmailsPendientesUseCase } from "../use-cases/enviar-emails-pendientes.use-case";
import { ReanudarDespachosUseCase } from "../use-cases/reanudar-despachos.use-case";

@Injectable()
export class DespacharPendientesJob {
  private enCurso = false;

  constructor(
    private readonly reanudarDespachos: ReanudarDespachosUseCase,
    private readonly enviarEmails: EnviarEmailsPendientesUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(DespacharPendientesJob.name);
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async ejecutar(): Promise<void> {
    // A slow mail server can make a run outlast the minute: overlapping runs would send the same email twice.
    if (this.enCurso) {
      return;
    }

    this.enCurso = true;

    try {
      await this.intentar("resume dispatches", () => this.reanudarDespachos.execute());
      await this.intentar("send the pending emails", () => this.enviarEmails.execute());
    } finally {
      this.enCurso = false;
    }
  }

  private async intentar(tarea: string, ejecutar: () => Promise<void>): Promise<void> {
    try {
      await ejecutar();
    } catch (error) {
      this.logger.error(`Failed to ${tarea}`, error);
    }
  }
}
