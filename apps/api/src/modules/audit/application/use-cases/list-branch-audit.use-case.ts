import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { BranchAuditRecord } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { BRANCH_REPOSITORY, type BranchRepository } from "../../../branches/domain/branch.repository";
import { LISTA_USUARIOS, type ListaUsuarios } from "../../../users/domain/lista-usuarios.repository";
import { AUDIT_REPOSITORY, type AuditRepository } from "../../domain/audit.repository";

@Injectable()
export class ListBranchAuditUseCase {
  constructor(
    @Inject(AUDIT_REPOSITORY) private readonly auditRepository: AuditRepository,
    @Inject(BRANCH_REPOSITORY) private readonly branchRepository: BranchRepository,
    @Inject(LISTA_USUARIOS) private readonly usuarios: ListaUsuarios,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ListBranchAuditUseCase.name);
  }

  async execute(branchId: string, viewerId: string): Promise<BranchAuditRecord[]> {
    const administrador = (await this.usuarios.buscarPorId(viewerId))?.obtenerRol() === "administrador";
    const party = await this.branchRepository.findById(branchId, viewerId);

    if (!administrador && !party) {
      throw new NotFoundException("Branch not found");
    }

    // To the party that does not work on the branch a Feedback does not exist (RF04), so neither does its record.
    const veFeedback = administrador || party?.puedeGestionar;
    const rows = (await this.auditRepository.listBranchAudit(branchId)).filter(({ action }) => veFeedback || action !== "FEEDBACK_ADDED");
    this.logger.log(`Branch audit listed branchId=${branchId} viewerId=${viewerId} count=${rows.length}`);
    return rows;
  }
}
