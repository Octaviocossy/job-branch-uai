import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { CvVersionRepository } from "../../domain/cv-version.repository";
import { GetCvFileUseCase } from "./get-cv-file.use-case";

const file = { nombre: "cv.pdf", tipo: "application/pdf", contenido: Buffer.from("pdf-bytes") };

describe("GetCvFileUseCase", () => {
  it("returns the file the repository holds for this owner", async () => {
    const findFile = vi.fn().mockResolvedValue(file);
    const useCase = new GetCvFileUseCase({ findFile } as unknown as CvVersionRepository, makeLogger());

    await expect(useCase.execute("u1", "cv1")).resolves.toBe(file);
    expect(findFile).toHaveBeenCalledWith("cv1", "u1");
  });

  it("returns null when the version is not the owner's or has no file", async () => {
    const useCase = new GetCvFileUseCase({ findFile: vi.fn().mockResolvedValue(null) } as unknown as CvVersionRepository, makeLogger());

    await expect(useCase.execute("u2", "cv1")).resolves.toBeNull();
  });
});
