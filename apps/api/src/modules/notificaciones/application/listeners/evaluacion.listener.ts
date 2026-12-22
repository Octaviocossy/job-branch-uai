import { Inject, Injectable } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { fechaHoraArgentina } from "../../../../shared/time/fecha-argentina";
import { EVALUACION_ASIGNADA_EVENT, type EvaluacionAsignadaEvent } from "../../../evaluaciones/domain/events/evaluacion-asignada.event";
import { EVALUACION_CORREGIDA_EVENT, type EvaluacionCorregidaEvent } from "../../../evaluaciones/domain/events/evaluacion-corregida.event";
import { EVALUACION_POR_CORREGIR_EVENT, type EvaluacionPorCorregirEvent } from "../../../evaluaciones/domain/events/evaluacion-por-corregir.event";
import { EVALUACION_POR_VENCER_EVENT, type EvaluacionPorVencerEvent } from "../../../evaluaciones/domain/events/evaluacion-por-vencer.event";
import { EVALUACION_VENCIDA_EVENT, type EvaluacionVencidaEvent } from "../../../evaluaciones/domain/events/evaluacion-vencida.event";
import { ORIGEN_NOTIFICACION_REPOSITORY, type OrigenNotificacionRepository } from "../../domain/origen-notificacion.repository";
import { notificarRama } from "../notificar-rama";
import { EmitirNotificacionUseCase } from "../use-cases/emitir-notificacion.use-case";

/** What happens to a technical evaluation reaches whoever has to act on it. */
@Injectable()
export class EvaluacionListener {
  constructor(
    @Inject(ORIGEN_NOTIFICACION_REPOSITORY) private readonly origenes: OrigenNotificacionRepository,
    private readonly emitir: EmitirNotificacionUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(EvaluacionListener.name);
  }

  @OnEvent(EVALUACION_ASIGNADA_EVENT)
  async handleAsignada({ evaluacionId, ramaId, usuarioId, titulo: test, fechaLimite }: EvaluacionAsignadaEvent): Promise<void> {
    await this.avisar({
      ramaId,
      tipo: "EVALUACION_PENDIENTE",
      idOrigen: evaluacionId,
      claveEvento: `${evaluacionId}:asignada`,
      destinatarios: [usuarioId],
      redactar: ({ puesto, empresa }) => ({
        titulo: `Tenés un test para rendir: ${puesto}`,
        mensaje: `${empresa} te asignó "${test}". Tenés tiempo hasta el ${fechaHoraArgentina(fechaLimite)}.`,
      }),
    });
  }

  @OnEvent(EVALUACION_POR_VENCER_EVENT)
  async handlePorVencer({ evaluacionId, ramaId, usuarioId, titulo: test, fechaLimite }: EvaluacionPorVencerEvent): Promise<void> {
    await this.avisar({
      ramaId,
      tipo: "EVALUACION_PENDIENTE",
      idOrigen: evaluacionId,
      claveEvento: `${evaluacionId}:recordatorio`,
      destinatarios: [usuarioId],
      redactar: ({ puesto, empresa }) => ({
        titulo: `Tu test vence pronto: ${puesto}`,
        mensaje: `Tenés tiempo hasta el ${fechaHoraArgentina(fechaLimite)} para rendir "${test}" de ${empresa}.`,
      }),
    });
  }

  @OnEvent(EVALUACION_VENCIDA_EVENT)
  async handleVencida({ evaluacionId, ramaId, recruiterUsuarioId, postulante, titulo: test }: EvaluacionVencidaEvent): Promise<void> {
    await this.avisar({
      ramaId,
      tipo: "RESULTADO_EVALUACION",
      idOrigen: evaluacionId,
      claveEvento: `${evaluacionId}:vencida`,
      destinatarios: [recruiterUsuarioId],
      redactar: ({ puesto }) => ({
        titulo: `Test vencido: ${puesto}`,
        mensaje: `${postulante} no inició "${test}" a tiempo.`,
      }),
    });
  }

  @OnEvent(EVALUACION_POR_CORREGIR_EVENT)
  async handlePorCorregir({ evaluacionId, ramaId, recruiterUsuarioId, postulante, puesto, titulo: test }: EvaluacionPorCorregirEvent): Promise<void> {
    await this.avisar({
      ramaId,
      tipo: "EVALUACION_PENDIENTE",
      idOrigen: evaluacionId,
      claveEvento: `${evaluacionId}:por-corregir`,
      destinatarios: [recruiterUsuarioId],
      redactar: () => ({
        titulo: `Tenés un test para corregir: ${puesto}`,
        mensaje: `${postulante} entregó "${test}" y hay ítems de código para puntuar.`,
      }),
    });
  }

  @OnEvent(EVALUACION_CORREGIDA_EVENT)
  async handleCorregida(evento: EvaluacionCorregidaEvent): Promise<void> {
    const { evaluacionId, ramaId, usuarioId, recruiterUsuarioId, evaluadorId, postulante, puesto, titulo: test, aprobada, puntajeObtenido, puntajeMaximo } = evento;
    const comun = { ramaId, tipo: "RESULTADO_EVALUACION", idOrigen: evaluacionId, claveEvento: `${evaluacionId}:corregida` } as const;
    const puntaje = `"${test}" con ${puntajeObtenido} de ${puntajeMaximo} puntos.`;

    await this.avisar({
      ...comun,
      destinatarios: [usuarioId],
      redactar: () => ({ titulo: `Resultado de tu test: ${puesto}`, mensaje: `${aprobada ? "Aprobaste" : "No aprobaste"} ${puntaje}` }),
    });

    // Whoever issued the verdict already knows it.
    if (evaluadorId === null) {
      await this.avisar({
        ...comun,
        destinatarios: [recruiterUsuarioId],
        redactar: () => ({ titulo: `Test corregido: ${puesto}`, mensaje: `${postulante} ${aprobada ? "aprobó" : "no aprobó"} ${puntaje}` }),
      });
    }
  }

  /** A notice about an evaluation; a failure never reaches whoever emitted the event. */
  private async avisar(aviso: Omit<Parameters<typeof notificarRama>[2], "tipoOrigen">): Promise<void> {
    try {
      await notificarRama(this.origenes, this.emitir, { ...aviso, tipoOrigen: "Evaluacion" });
    } catch (error) {
      this.logger.error(`Failed to notify evaluacion id=${aviso.idOrigen}`, error);
    }
  }
}
