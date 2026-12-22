import { NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { BranchRepository } from "../../../branches/domain/branch.repository";
import type { ListaUsuarios } from "../../../users/domain/lista-usuarios.repository";
import type { Usuario } from "../../../users/domain/usuario";
import type { AuditRepository } from "../../domain/audit.repository";
import { ListBranchAuditUseCase } from "./list-branch-audit.use-case";

describe("ListBranchAuditUseCase", () => {
  it("allows an Administrator and returns branch audit rows", async () => {
    const admin = { obtenerRol: () => "administrador" } as Usuario;
    const audit = { listBranchAudit: vi.fn().mockResolvedValue([{ id: "a1" }]) } as unknown as AuditRepository;
    const branches = { findById: vi.fn().mockResolvedValue(null) } as unknown as BranchRepository;
    const usuarios = { buscarPorId: vi.fn().mockResolvedValue(admin) } as unknown as ListaUsuarios;
    const useCase = new ListBranchAuditUseCase(audit, branches, usuarios, makeLogger());

    await expect(useCase.execute("branch-1", "admin-1")).resolves.toEqual([{ id: "a1" }]);
  });

  it("allows a branch party", async () => {
    const audit = { listBranchAudit: vi.fn().mockResolvedValue([]) } as unknown as AuditRepository;
    const branches = { findById: vi.fn().mockResolvedValue({ id: "branch-1" }) } as unknown as BranchRepository;
    const usuarios = { buscarPorId: vi.fn().mockResolvedValue(null) } as unknown as ListaUsuarios;
    const useCase = new ListBranchAuditUseCase(audit, branches, usuarios, makeLogger());

    await expect(useCase.execute("branch-1", "party-1")).resolves.toEqual([]);
  });

  it.each([
    { quien: "who works on the branch", puedeGestionar: true, acciones: ["FEEDBACK_ADDED", "HITO_ADDED"] },
    { quien: "the other party", puedeGestionar: false, acciones: ["HITO_ADDED"] },
  ])("shows $quien the actions $acciones", async ({ puedeGestionar, acciones }) => {
    const audit = { listBranchAudit: vi.fn().mockResolvedValue([{ action: "FEEDBACK_ADDED" }, { action: "HITO_ADDED" }]) } as unknown as AuditRepository;
    const branches = { findById: vi.fn().mockResolvedValue({ id: "branch-1", puedeGestionar }) } as unknown as BranchRepository;
    const usuarios = { buscarPorId: vi.fn().mockResolvedValue(null) } as unknown as ListaUsuarios;
    const useCase = new ListBranchAuditUseCase(audit, branches, usuarios, makeLogger());

    expect((await useCase.execute("branch-1", "party-1")).map(({ action }) => action)).toEqual(acciones);
  });

  it("does not reveal a stranger's branch audit", async () => {
    const audit = { listBranchAudit: vi.fn() } as unknown as AuditRepository;
    const branches = { findById: vi.fn().mockResolvedValue(null) } as unknown as BranchRepository;
    const usuarios = { buscarPorId: vi.fn().mockResolvedValue(null) } as unknown as ListaUsuarios;
    const useCase = new ListBranchAuditUseCase(audit, branches, usuarios, makeLogger());

    await expect(useCase.execute("branch-1", "stranger-1")).rejects.toBeInstanceOf(NotFoundException);
  });
});
