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

const PROCESOS = { technology: "React", applications: 2, rejections: 1, advances: 1, testsPassed: 0, testsFailed: 0 };

// No heatmap and no sources: the charts need a size that jsdom does not give them. A test that gives the heatmap one
// entry reads its legend, which is not part of the chart.
const OVERVIEW: AnalyticsOverview = {
  conversion: [],
  roi: [{ cvVersionId: "a2222222-2222-4222-8222-222222222222", cvVersion: "v2.1 — React", postulante: "Alan Turing", applications: 2, interviews: 1, roi: 0.5 }],
  heatmap: [],
  gaps: [{ skill: "Kubernetes", missingCount: 2, measured: false }],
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

    expect(await screen.findByText("Todavía no hay datos suficientes: hace falta al menos un proceso con avance o rechazo, o un test corregido.")).toBeInTheDocument();
    expect(screen.getByText("Ningún perfil tiene aplicaciones registradas.")).toBeInTheDocument();
  });

  it("shows the tests in the heatmap only when some technology has one", async () => {
    vi.mocked(analytics_service.overview).mockResolvedValue(okResult({ ...OVERVIEW, heatmap: [PROCESOS] }));
    show(ALL_POSTULANTE_CODES);

    expect(await screen.findByText("Fue rechazado")).toBeInTheDocument();
    expect(screen.queryByText("Test aprobado")).not.toBeInTheDocument();
    expect(screen.queryByText("Test desaprobado")).not.toBeInTheDocument();
  });

  it.each(["testsPassed", "testsFailed"])("adds both tests to the legend when a technology has %s", async (cuenta) => {
    vi.mocked(analytics_service.overview).mockResolvedValue(okResult({ ...OVERVIEW, heatmap: [{ ...PROCESOS, [cuenta]: 1 }] }));
    show(ALL_POSTULANTE_CODES);

    expect(await screen.findByText("Test aprobado")).toBeInTheDocument();
    expect(screen.getByText("Test desaprobado")).toBeInTheDocument();
  });

  it("tags the gaps that were measured", async () => {
    vi.mocked(analytics_service.overview).mockResolvedValue(okResult({ ...OVERVIEW, gaps: [...OVERVIEW.gaps, { skill: "Node.js", missingCount: 1, measured: true }] }));
    show(ALL_POSTULANTE_CODES);

    expect(await screen.findByText("Medido")).toBeInTheDocument();
    expect(screen.getByText("Node.js").parentElement).toHaveTextContent("Medido1x");
    expect(screen.getByText("Kubernetes").parentElement).not.toHaveTextContent("Medido");
  });

  it("says that an approved test counts as an interview", async () => {
    show(ALL_POSTULANTE_CODES);

    expect(await screen.findByText(/Un test aprobado cuenta como entrevista\./)).toBeInTheDocument();
  });
});
