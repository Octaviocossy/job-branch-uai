import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { ChatAuditRecord } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { BRANCH_REPOSITORY, type BranchRepository } from "../../../branches/domain/branch.repository";
import { LISTA_USUARIOS, type ListaUsuarios } from "../../../users/domain/lista-usuarios.repository";
import { AUDIT_REPOSITORY, type AuditRepository } from "../../domain/audit.repository";

@Injectable()
export class ListChatAuditUseCase {
  constructor(
    @Inject(AUDIT_REPOSITORY) private readonly auditRepository: AuditRepository,
    @Inject(BRANCH_REPOSITORY) private readonly branchRepository: BranchRepository,
    @Inject(LISTA_USUARIOS) private readonly usuarios: ListaUsuarios,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ListChatAuditUseCase.name);
  }

  async execute(branchId: string, viewerId: string): Promise<ChatAuditRecord[]> {
    const administrador = (await this.usuarios.buscarPorId(viewerId))?.obtenerRol() === "administrador";
    const party = await this.branchRepository.findById(branchId, viewerId);

    if (!administrador && !party) {
      throw new NotFoundException("Branch not found");
    }

    const rows = await this.auditRepository.listChatAudit(branchId);
    this.logger.log(`Chat audit listed branchId=${branchId} viewerId=${viewerId} count=${rows.length}`);
    return rows;
  }
}
