import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { CvVersionRepository } from "../../../cv-versions/domain/cv-version.repository";
import type { BranchRepository } from "../../domain/branch.repository";
import { GetBranchCvUseCase } from "./get-branch-cv.use-case";

const file = { nombre: "cv.pdf", tipo: "application/pdf", contenido: Buffer.from("pdf-bytes") };

function setup(rama: { cvVersionId: string; postulanteId: string } | null, stored: typeof file | null = file) {
  const buscarCvDeRama = vi.fn().mockResolvedValue(rama);
  const findFile = vi.fn().mockResolvedValue(stored);
  const useCase = new GetBranchCvUseCase({ buscarCvDeRama } as unknown as BranchRepository, { findFile } as unknown as CvVersionRepository, makeLogger());

  return { buscarCvDeRama, findFile, useCase };
}

describe("GetBranchCvUseCase", () => {
  it("reads the file as its owner for the responsible Recruiter", async () => {
    const { buscarCvDeRama, findFile, useCase } = setup({ cvVersionId: "cv1", postulanteId: "u1" });

    await expect(useCase.execute("b1", "r1")).resolves.toBe(file);
    expect(buscarCvDeRama).toHaveBeenCalledWith("b1", "r1");
    expect(findFile).toHaveBeenCalledWith("cv1", "u1");
  });

  it("returns null and reads no file for anyone who is not the responsible Recruiter", async () => {
    const { findFile, useCase } = setup(null);

    await expect(useCase.execute("b1", "r2")).resolves.toBeNull();
    expect(findFile).not.toHaveBeenCalled();
  });

  it("returns null when the version of the branch has no file", async () => {
    const { useCase } = setup({ cvVersionId: "cv1", postulanteId: "u1" }, null);

    await expect(useCase.execute("b1", "r1")).resolves.toBeNull();
  });
});
