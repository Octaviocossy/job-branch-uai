import { Inject, Injectable } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { BRANCH_ARCHIVED_EVENT, type BranchArchivedEvent } from "../../../branches/domain/events/branch-archived.event";
import { HITO_CREATED_EVENT, type HitoCreatedEvent } from "../../../branches/domain/events/hito-created.event";
import { ORIGEN_NOTIFICACION_REPOSITORY, type OrigenNotificacionRepository } from "../../domain/origen-notificacion.repository";
import { notificarRama } from "../notificar-rama";
import { EmitirNotificacionUseCase } from "../use-cases/emitir-notificacion.use-case";

/** Whoever moved the branch knows already: only the other party is notified. */
@Injectable()
export class CambioEstadoRamaListener {
  constructor(
    @Inject(ORIGEN_NOTIFICACION_REPOSITORY) private readonly origenes: OrigenNotificacionRepository,
    private readonly emitir: EmitirNotificacionUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(CambioEstadoRamaListener.name);
  }

  @OnEvent(HITO_CREATED_EVENT)
  async handleHitoCreated({ branchId, hito, autorId, estadoAnterior, usuarioId, recruiterUsuarioId }: HitoCreatedEvent): Promise<void> {
    // A Hito can also record news within the same stage.
    if (hito.status === estadoAnterior) {
      return;
    }

    try {
      await notificarRama(this.origenes, this.emitir, {
        ramaId: branchId,
        tipo: "CAMBIO_ESTADO_RAMA",
        tipoOrigen: "Rama",
        claveEvento: hito.id,
        destinatarios: [usuarioId, recruiterUsuarioId].filter((id) => id !== autorId),
        redactar: ({ puesto, empresa }) =>
          estadoAnterior === null
            ? { titulo: `Nueva postulación: ${puesto}`, mensaje: `Un reclutador inició un proceso tuyo en ${empresa}.` }
            : { titulo: `Cambio de estado: ${puesto}`, mensaje: `La postulación a ${empresa} pasó de ${estadoAnterior} a ${hito.status}.` },
      });
    } catch (error) {
      this.logger.error(`Failed to notify hito id=${hito.id}`, error);
    }
  }

  @OnEvent(BRANCH_ARCHIVED_EVENT)
  async handleBranchArchived({ branch, hitoId, autorId, usuarioId, recruiterUsuarioId }: BranchArchivedEvent): Promise<void> {
    try {
      await notificarRama(this.origenes, this.emitir, {
        ramaId: branch.id,
        tipo: "CAMBIO_ESTADO_RAMA",
        tipoOrigen: "Rama",
        // The Archivo Hito, as for a change of stage: a branch can be archived more than once (invariant 24).
        claveEvento: hitoId,
        destinatarios: [usuarioId, recruiterUsuarioId].filter((id) => id !== autorId),
        redactar: ({ puesto, empresa }) => ({ titulo: `Rama archivada: ${puesto}`, mensaje: `La otra parte archivó la postulación a ${empresa}.` }),
      });
    } catch (error) {
      this.logger.error(`Failed to notify the archiving of branch id=${branch.id}`, error);
    }
  }
}
