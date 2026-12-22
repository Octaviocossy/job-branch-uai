import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { CvVersionRecord, CvVersionRepository } from "../../domain/cv-version.repository";
import { UpdateCvVersionUseCase } from "./update-cv-version.use-case";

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
    computeRendimiento: vi.fn().mockResolvedValue({ applications: 0, interviews: 0 }),
    ...overrides,
  };
}

const disponible: CvVersionRecord = {
  id: "cv1",
  name: "v1",
  focus: "General",
  tags: [],
  esPerfilSalida: false,
  estado: "disponible",
  tamanioBytes: 1024,
  createdAt: "2024-01-10",
  snapshotVacanteId: null,
  archivoNombre: "cv.pdf",
  cartaPresentacion: "Estimados",
};

const usada = () => vi.fn().mockResolvedValue({ applications: 2, interviews: 1 });

describe("UpdateCvVersionUseCase", () => {
  it("throws NotFoundException when the version does not belong to the user", async () => {
    const repo = makeRepo({ findById: vi.fn().mockResolvedValue(null) });
    const useCase = new UpdateCvVersionUseCase(repo, makeLogger());

    await expect(useCase.execute("u1", "cv1", { focus: "Backend" })).rejects.toBeInstanceOf(NotFoundException);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it("rejects editing an archived version", async () => {
    const repo = makeRepo({ findById: vi.fn().mockResolvedValue({ ...disponible, estado: "archivado" }) });
    const useCase = new UpdateCvVersionUseCase(repo, makeLogger());

    await expect(useCase.execute("u1", "cv1", { focus: "Backend" })).rejects.toBeInstanceOf(BadRequestException);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it("changes the name and the cover letter of a version that no Application uses", async () => {
    const updated: CvVersionRecord = { ...disponible, name: "v2", cartaPresentacion: null };
    const repo = makeRepo({ findById: vi.fn().mockResolvedValue(disponible), update: vi.fn().mockResolvedValue(updated) });
    const useCase = new UpdateCvVersionUseCase(repo, makeLogger());

    const result = await useCase.execute("u1", "cv1", { name: "v2", cartaPresentacion: null });

    expect(repo.update).toHaveBeenCalledWith("cv1", "u1", { name: "v2", cartaPresentacion: null });
    expect(result).toEqual({ ...updated, rendimiento: { applications: 0, interviews: 0 } });
  });

  it.each([
    { name: "v2" },
    { cartaPresentacion: "Otra" },
    { cartaPresentacion: null },
    { focus: "Backend", name: "v2" },
  ])("RF07: refuses %o on a version that an Application uses", async (input) => {
    const repo = makeRepo({ findById: vi.fn().mockResolvedValue(disponible), computeRendimiento: usada() });
    const useCase = new UpdateCvVersionUseCase(repo, makeLogger());

    const error = await useCase.execute("u1", "cv1", input).catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getResponse()).toMatchObject({ statusCode: 409, codigo: "CV_EN_USO" });
    expect(repo.update).not.toHaveBeenCalled();
  });

  it("RF07: still changes the focus and the tags of a version that an Application uses", async () => {
    const updated: CvVersionRecord = { ...disponible, focus: "Backend", tags: ["node"] };
    const repo = makeRepo({
      findById: vi.fn().mockResolvedValue(disponible),
      update: vi.fn().mockResolvedValue(updated),
      computeRendimiento: usada(),
    });
    const useCase = new UpdateCvVersionUseCase(repo, makeLogger());

    const result = await useCase.execute("u1", "cv1", { focus: "Backend", tags: ["node"] });

    expect(repo.update).toHaveBeenCalledWith("cv1", "u1", { focus: "Backend", tags: ["node"] });
    expect(result.rendimiento).toEqual({ applications: 2, interviews: 1 });
  });

  it("RF07: refuses when an Application was opened between the check and the write", async () => {
    const repo = makeRepo({ findById: vi.fn().mockResolvedValue(disponible), update: vi.fn().mockResolvedValue(null) });
    const useCase = new UpdateCvVersionUseCase(repo, makeLogger());

    await expect(useCase.execute("u1", "cv1", { name: "v2" })).rejects.toMatchObject({ response: { codigo: "CV_EN_USO" } });
  });
});
