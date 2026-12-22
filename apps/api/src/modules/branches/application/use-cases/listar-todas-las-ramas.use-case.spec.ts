import type { BranchSummary } from "@repo/models";
import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { BranchRepository } from "../../domain/branch.repository";
import { ListarTodasLasRamasUseCase } from "./listar-todas-las-ramas.use-case";

describe("ListarTodasLasRamasUseCase", () => {
  it("answers every branch as the repository lists them", async () => {
    const items = [{ id: "b2", archived: true }, { id: "b1" }] as BranchSummary[];
    const repo = { listarTodas: vi.fn().mockResolvedValue(items) } as unknown as BranchRepository;

    await expect(new ListarTodasLasRamasUseCase(repo, makeLogger()).execute()).resolves.toEqual({ items });
  });
});
