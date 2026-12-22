import { Inject, Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import type { BranchSummary, ReassignBranchInput } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { hoyArgentina } from "../../../../shared/time/fecha-argentina";
import { PERSONA_REPOSITORY, type PersonaRepository } from "../../../persona/domain/persona.repository";
import { BRANCH_REPOSITORY, type BranchRepository } from "../../domain/branch.repository";
import {
  PostulacionArchivadaError,
  PostulacionModificadaError,
  RamaSinResponsableError,
  RecruiterInvalidoError,
  RecruiterSinCambiosError,
} from "../../domain/errors/postulacion.errors";
import { BRANCH_REASSIGNED_EVENT, type BranchReassignedEvent } from "../../domain/events/branch-reassigned.event";

/** The Administrador hands a published branch to another Recruiter (RF12). The Vacante keeps who published it. */
@Injectable()
export class ReasignarRamaUseCase {
  constructor(
    @Inject(BRANCH_REPOSITORY) private readonly branchRepository: BranchRepository,
    @Inject(PERSONA_REPOSITORY) private readonly personaRepository: PersonaRepository,
    private readonly logger: AppLogger,
    private readonly eventEmitter: EventEmitter2,
  ) {
    this.logger.setContext(ReasignarRamaUseCase.name);
  }

  async execute(id: string, administradorId: string, { recruiterId }: ReassignBranchInput): Promise<BranchSummary | null> {
    this.logger.debug(`Reassigning branch id=${id} recruiterId=${recruiterId}`);
    const rama = await this.branchRepository.buscarResumen(id);

    if (!rama) {
      return null;
    }

    const { responsable, postulante, status, archived } = rama;

    if (!responsable) {
      throw new RamaSinResponsableError();
    }

    if (archived) {
      throw new PostulacionArchivadaError();
    }

    const nuevo = await this.personaRepository.buscarRecruiter(recruiterId);

    if (!nuevo) {
      throw new RecruiterInvalidoError();
    }

    if (nuevo.usuarioId === responsable.usuarioId) {
      throw new RecruiterSinCambiosError();
    }

    const hito = await this.branchRepository.reasignar(id, { anteriorId: responsable.usuarioId, recruiterId: nuevo.usuarioId }, administradorId, {
      tipo: "Asignación de responsable",
      date: hoyArgentina(),
      status,
      observaciones: `De ${responsable.nombre} a ${nuevo.nombre}`,
    });

    if (!hito) {
      // The branch was archived or reassigned since it was read.
      const actual = await this.branchRepository.buscarResumen(id);

      if (!actual) {
        return null;
      }

      throw actual.archived ? new PostulacionArchivadaError() : new PostulacionModificadaError();
    }

    // Emit AFTER persistence succeeds — never before (see §7).
    this.eventEmitter.emit(BRANCH_REASSIGNED_EVENT, {
      branchId: id,
      hitoId: hito.id,
      autorId: administradorId,
      usuarioId: postulante.usuarioId,
      recruiterUsuarioId: nuevo.usuarioId,
      recruiterNombre: nuevo.nombre,
    } satisfies BranchReassignedEvent);
    this.logger.log(`Branch reassigned id=${id} recruiterId=${nuevo.usuarioId}`);

    return this.branchRepository.buscarResumen(id);
  }
}
