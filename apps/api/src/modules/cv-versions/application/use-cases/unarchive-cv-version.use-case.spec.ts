import { BadRequestException, NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { CvVersionRecord, CvVersionRepository } from "../../domain/cv-version.repository";
import { UnarchiveCvVersionUseCase } from "./unarchive-cv-version.use-case";

function makeRepo(overrides: Partial<CvVersionRepository> = {}): CvVersionRepository {
  return {
    findAllByUser: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateFile: vi.fn(),
    findFile: vi.fn(),
    setOutputProfile: vi.fn(),
    setSnapshotVacante: vi.fn(),
    archive: vi.fn(),
    unarchive: vi.fn(),
    computeRendimiento: vi.fn().mockResolvedValue({ applications: 3, interviews: 0 }),
    ...overrides,
  };
}

const archivado: CvVersionRecord = {
  id: "cv1",
  name: "v1",
  focus: "General",
  tags: [],
  esPerfilSalida: false,
  estado: "archivado",
  tamanioBytes: 1024,
  createdAt: "2024-01-10",
  snapshotVacanteId: null,
  archivoNombre: "cv.pdf",
  cartaPresentacion: "Estimados",
};

describe("UnarchiveCvVersionUseCase", () => {
  it("throws NotFoundException when the version does not belong to the user", async () => {
    const repo = makeRepo({ findById: vi.fn().mockResolvedValue(null) });
    const useCase = new UnarchiveCvVersionUseCase(repo, makeLogger());

    await expect(useCase.execute("u1", "cv1")).rejects.toBeInstanceOf(NotFoundException);
    expect(repo.unarchive).not.toHaveBeenCalled();
  });

  it.each(["borrador", "disponible", "seleccionado_salida"] as const)("rejects a version in %s", async (estado) => {
    const repo = makeRepo({ findById: vi.fn().mockResolvedValue({ ...archivado, estado }) });
    const useCase = new UnarchiveCvVersionUseCase(repo, makeLogger());

    await expect(useCase.execute("u1", "cv1")).rejects.toBeInstanceOf(BadRequestException);
    expect(repo.unarchive).not.toHaveBeenCalled();
  });

  it("brings an archived version back to disponible and keeps its ROI history", async () => {
    const disponible: CvVersionRecord = { ...archivado, estado: "disponible" };
    const repo = makeRepo({ findById: vi.fn().mockResolvedValue(archivado), unarchive: vi.fn().mockResolvedValue(disponible) });
    const useCase = new UnarchiveCvVersionUseCase(repo, makeLogger());

    const result = await useCase.execute("u1", "cv1");

    expect(repo.unarchive).toHaveBeenCalledWith("cv1", "u1");
    expect(result).toEqual({ ...disponible, rendimiento: { applications: 3, interviews: 0 } });
  });
});
