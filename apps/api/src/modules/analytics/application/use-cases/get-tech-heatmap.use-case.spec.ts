import { describe, expect, it, vi } from "vitest";
import type { AppLogger } from "../../../../shared/logger/app.logger";
import type { AnalyticsApplicationRow, AnalyticsReadRepository } from "../../domain/analytics-read.repository";
import { GetTechHeatmapUseCase } from "./get-tech-heatmap.use-case";

function makeLogger(): AppLogger {
  return { setContext: vi.fn(), log: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() } as unknown as AppLogger;
}

describe("GetTechHeatmapUseCase", () => {
  it("folds applications into a rejections-sorted tech heatmap", async () => {
    const rows: AnalyticsApplicationRow[] = [
      {
        id: "a",
        cvVersionId: "cv-1",
        cvVersion: "v1",
        postulanteId: "ana",
        postulante: "Ana",
        status: "Rechazado",
        techStack: ["Java"],
        source: null,
        hitoStatuses: [],
        habilidadesFaltantes: [],
        entrevistaObtenida: false,
        resultados: [],
      },
      {
        id: "b",
        cvVersionId: "cv-1",
        cvVersion: "v1",
        postulanteId: "ana",
        postulante: "Ana",
        status: "Oferta",
        techStack: ["React"],
        source: null,
        hitoStatuses: [],
        habilidadesFaltantes: [],
        entrevistaObtenida: false,
        resultados: [],
      },
    ];
    const repo = {
      findApplicationsByUser: vi.fn().mockResolvedValue(rows),
    } as unknown as AnalyticsReadRepository;
    const useCase = new GetTechHeatmapUseCase(repo, makeLogger());

    const result = await useCase.execute("user-1");

    expect(repo.findApplicationsByUser).toHaveBeenCalledWith("user-1");
    expect(result).toEqual([
      { technology: "Java", applications: 1, rejections: 1, advances: 0, testsPassed: 0, testsFailed: 0 },
      { technology: "React", applications: 1, rejections: 0, advances: 1, testsPassed: 0, testsFailed: 0 },
    ]);
  });
});
