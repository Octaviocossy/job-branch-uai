import { Injectable } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { CerrarPendientesUseCase } from "../use-cases/cerrar-pendientes.use-case";
import { ConsolidarPendientesUseCase } from "../use-cases/consolidar-pendientes.use-case";
import { RecordarVencimientosUseCase } from "../use-cases/recordar-vencimientos.use-case";

@Injectable()
export class EvaluacionesJob {
  private enCurso = false;

  constructor(
    private readonly cerrarPendientes: CerrarPendientesUseCase,
    private readonly recordarVencimientos: RecordarVencimientosUseCase,
    private readonly consolidarPendientes: ConsolidarPendientesUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(EvaluacionesJob.name);
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async ejecutar(): Promise<void> {
    // A run over a long backlog can outlast the minute: the next one waits for it instead of repeating its work.
    if (this.enCurso) {
      return;
    }

    this.enCurso = true;

    try {
      // Closing goes first, so that a test about to be cancelled is not reminded.
      await this.intentar("close the pending evaluaciones", () => this.cerrarPendientes.execute());
      await this.intentar("remind the deadlines", () => this.recordarVencimientos.execute());
      // After closing, which delivers overdue attempts and so can issue verdicts.
      await this.intentar("consolidate the pending results", () => this.consolidarPendientes.execute());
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
