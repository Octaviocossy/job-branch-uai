import { describe, expect, it, vi } from "vitest";
import type { AppLogger } from "../../../../shared/logger/app.logger";
import type { AnalyticsApplicationRow, AnalyticsReadRepository } from "../../domain/analytics-read.repository";
import { GetProfileRoiUseCase } from "./get-profile-roi.use-case";

function makeLogger(): AppLogger {
  return { setContext: vi.fn(), log: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() } as unknown as AppLogger;
}

describe("GetProfileRoiUseCase", () => {
  it("returns per-CV ROI sorted with the best-performing CV first", async () => {
    const rows: AnalyticsApplicationRow[] = [
      {
        id: "a",
        cvVersionId: "cv-low",
        cvVersion: "v1",
        postulanteId: "ana",
        postulante: "Ana",
        status: "Enviado",
        techStack: [],
        source: null,
        hitoStatuses: [],
        habilidadesFaltantes: [],
        entrevistaObtenida: false,
        resultados: [],
      },
      {
        id: "b",
        cvVersionId: "cv-high",
        cvVersion: "v1",
        postulanteId: "ana",
        postulante: "Ana",
        status: "Oferta",
        techStack: [],
        source: null,
        hitoStatuses: ["Entrevista Técnica"],
        habilidadesFaltantes: [],
        entrevistaObtenida: true,
        resultados: [],
      },
    ];
    const repo = {
      findApplicationsByUser: vi.fn().mockResolvedValue(rows),
    } as unknown as AnalyticsReadRepository;
    const useCase = new GetProfileRoiUseCase(repo, makeLogger());

    const result = await useCase.execute("user-1");

    expect(repo.findApplicationsByUser).toHaveBeenCalledWith("user-1");
    expect(result[0]).toEqual({ cvVersionId: "cv-high", cvVersion: "v1", postulante: "Ana", applications: 1, interviews: 1, roi: 1 });
    expect(result[1]).toEqual({ cvVersionId: "cv-low", cvVersion: "v1", postulante: "Ana", applications: 1, interviews: 0, roi: 0 });
  });
});
