import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AnalyticsOverview } from "@/models";
import { okResult } from "@/test/api-error-fixture";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { ALL_POSTULANTE_CODES, RECRUITER_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { clearAuthToken, setAuthToken } from "@/utilities/auth-token.utility";

vi.mock("@/services/analytics.service", () => ({ analytics_service: { overview: vi.fn() } }));

vi.mock("@/services/auth.service", () => ({
  auth_service: { me: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn() },
}));

import { analytics_service } from "@/services/analytics.service";
import { auth_service } from "@/services/auth.service";
import { AnalyticsView } from "./analytics-view";

// No heatmap and no sources: the charts need a size that jsdom does not give them.
const OVERVIEW: AnalyticsOverview = {
  conversion: [],
  roi: [{ cvVersionId: "a2222222-2222-4222-8222-222222222222", cvVersion: "v2.1 — React", postulante: "Alan Turing", applications: 2, interviews: 1, roi: 0.5 }],
  heatmap: [],
  gaps: [{ skill: "Kubernetes", missingCount: 2 }],
  sources: [],
  stats: { roiGlobal: 0.5, gapHabilidades: ["Kubernetes"] },
};

describe("AnalyticsView", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.mocked(analytics_service.overview).mockReset().mockResolvedValue(okResult(OVERVIEW));
    vi.mocked(auth_service.me).mockReset();
    setAuthToken("test-token");
  });

  afterEach(() => {
    clearAuthToken();
  });

  function show(codes: string[]) {
    vi.mocked(auth_service.me).mockResolvedValue(okResult(sessionWith(codes)));
    renderWithClient(<AnalyticsView />);
  }

  it("speaks to a Recruiter of the processes they run, and says whose each profile is", async () => {
    show(RECRUITER_CODES);

    expect(await screen.findByText("Métricas de los procesos a tu cargo")).toBeInTheDocument();
    expect(screen.getByText("Tecnologías en vacantes donde los candidatos avanzaron o fueron rechazados")).toBeInTheDocument();
    expect(screen.getByText("v2.1 — React — Alan Turing")).toBeInTheDocument();
  });

  it("speaks to a Postulante of their own search", async () => {
    show(ALL_POSTULANTE_CODES);

    expect(await screen.findByText("Métricas de rendimiento de tu pipeline de búsqueda")).toBeInTheDocument();
    expect(screen.getByText("v2.1 — React")).toBeInTheDocument();
    expect(screen.getByText("Kubernetes")).toBeInTheDocument();
    expect(screen.getByText("2x")).toBeInTheDocument();
  });

  it("says why there is nothing to show yet", async () => {
    vi.mocked(analytics_service.overview).mockResolvedValue(okResult({ ...OVERVIEW, roi: [] }));
    show(ALL_POSTULANTE_CODES);

    expect(await screen.findByText("Todavía no hay datos suficientes: hace falta al menos un proceso con avance o rechazo.")).toBeInTheDocument();
    expect(screen.getByText("Ningún perfil tiene aplicaciones registradas.")).toBeInTheDocument();
  });
});
