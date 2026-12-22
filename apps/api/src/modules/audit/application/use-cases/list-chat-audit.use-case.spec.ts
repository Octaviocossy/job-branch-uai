import { NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { BranchRepository } from "../../../branches/domain/branch.repository";
import type { ListaUsuarios } from "../../../users/domain/lista-usuarios.repository";
import type { Usuario } from "../../../users/domain/usuario";
import type { AuditRepository } from "../../domain/audit.repository";
import { ListChatAuditUseCase } from "./list-chat-audit.use-case";

describe("ListChatAuditUseCase", () => {
  it("allows a branch party and returns chat metadata", async () => {
    const audit = { listChatAudit: vi.fn().mockResolvedValue([{ action: "MESSAGE_SENT" }]) } as unknown as AuditRepository;
    const branches = { findById: vi.fn().mockResolvedValue({ id: "branch-1" }) } as unknown as BranchRepository;
    const usuarios = { buscarPorId: vi.fn().mockResolvedValue(null) } as unknown as ListaUsuarios;
    const useCase = new ListChatAuditUseCase(audit, branches, usuarios, makeLogger());

    await expect(useCase.execute("branch-1", "party-1")).resolves.toEqual([{ action: "MESSAGE_SENT" }]);
  });

  it("allows an Administrator", async () => {
    const admin = { obtenerRol: () => "administrador" } as Usuario;
    const audit = { listChatAudit: vi.fn().mockResolvedValue([]) } as unknown as AuditRepository;
    const branches = { findById: vi.fn().mockResolvedValue(null) } as unknown as BranchRepository;
    const usuarios = { buscarPorId: vi.fn().mockResolvedValue(admin) } as unknown as ListaUsuarios;
    const useCase = new ListChatAuditUseCase(audit, branches, usuarios, makeLogger());

    await expect(useCase.execute("branch-1", "admin-1")).resolves.toEqual([]);
  });

  it("rejects strangers", async () => {
    const audit = { listChatAudit: vi.fn() } as unknown as AuditRepository;
    const branches = { findById: vi.fn().mockResolvedValue(null) } as unknown as BranchRepository;
    const usuarios = { buscarPorId: vi.fn().mockResolvedValue(null) } as unknown as ListaUsuarios;
    const useCase = new ListChatAuditUseCase(audit, branches, usuarios, makeLogger());

    await expect(useCase.execute("branch-1", "stranger-1")).rejects.toBeInstanceOf(NotFoundException);
  });
});
