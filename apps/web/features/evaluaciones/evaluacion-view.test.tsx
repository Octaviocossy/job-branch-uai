import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { errorResult, okResult } from "@/test/api-error-fixture";
import { evaluacion } from "@/test/evaluacion-fixture";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { ALL_POSTULANTE_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { setAuthToken } from "@/utilities/auth-token.utility";

vi.mock("@/services/auth.service", () => ({ auth_service: { me: vi.fn() } }));
vi.mock("@/services/evaluaciones.service", () => ({ evaluaciones_service: { view: vi.fn() } }));

import { auth_service } from "@/services/auth.service";
import { evaluaciones_service } from "@/services/evaluaciones.service";
import { EvaluacionView } from "./evaluacion-view";

const ASIGNADA = evaluacion();
const SIN_VEREDICTO = "Se archivó sin veredicto al cerrarse el proceso. No cuenta en ninguna métrica.";

describe("EvaluacionView", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.resetAllMocks();
    setAuthToken("test-token");
    vi.mocked(auth_service.me).mockResolvedValue(okResult(sessionWith(ALL_POSTULANTE_CODES)));
    vi.mocked(evaluaciones_service.view).mockResolvedValue(okResult(ASIGNADA));
  });

  it("shows the test, its position, its limits and the way to the branch", async () => {
    renderWithClient(<EvaluacionView id={ASIGNADA.id} />);

    expect(await screen.findByRole("heading", { name: "React avanzado v1.0" })).toBeInTheDocument();
    expect(screen.getByText("Senior Frontend Engineer · Mercado Libre")).toBeInTheDocument();
    expect(screen.getByText("45 min")).toBeInTheDocument();
    expect(screen.getByText("Preguntas").nextElementSibling).toHaveTextContent("2");
    expect(screen.getByText("TypeScript")).toBeInTheDocument();
    expect(screen.getByText("Asignada")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Ver rama" })).toHaveAttribute("href", `/branches/${ASIGNADA.ramaId}`);
    expect(screen.queryByText(SIN_VEREDICTO)).not.toBeInTheDocument();
  });

  it("says an evaluation archived without a verdict counts for nothing", async () => {
    vi.mocked(evaluaciones_service.view).mockResolvedValue(okResult(evaluacion({ estado: "Archivada" })));
    renderWithClient(<EvaluacionView id={ASIGNADA.id} />);

    expect(await screen.findByText(SIN_VEREDICTO)).toBeInTheDocument();
  });

  it("does not say so of an archived evaluation that has a verdict", async () => {
    vi.mocked(evaluaciones_service.view).mockResolvedValue(okResult(evaluacion({ estado: "Archivada", fechaVeredicto: "2026-12-23T10:00:00.000Z" })));
    renderWithClient(<EvaluacionView id={ASIGNADA.id} />);

    expect(await screen.findByText("Archivada")).toBeInTheDocument();
    expect(screen.queryByText(SIN_VEREDICTO)).not.toBeInTheDocument();
  });

  it.each([
    ["the Postulante", false, ""],
    ["who corrects it", true, " Si hace falta, podés asignar una nueva desde la rama."],
  ])("tells %s when an expired one did so", async (_quien, puedeCorregir, agregado) => {
    const fechaLimite = new Date(2026, 11, 28, 15, 5).toISOString();
    vi.mocked(evaluaciones_service.view).mockResolvedValue(okResult(evaluacion({ estado: "Vencida", fechaLimite, puedeCorregir })));
    renderWithClient(<EvaluacionView id={ASIGNADA.id} />);

    expect(await screen.findByText(/sin que se iniciara/)).toHaveTextContent(`Venció el 28 dic 2026, 15:05 sin que se iniciara. No cuenta en ninguna métrica.${agregado}`, {
      normalizeWhitespace: true,
    });
    expect(screen.queryByText(SIN_VEREDICTO)).not.toBeInTheDocument();
  });

  it("shows the server's error", async () => {
    vi.mocked(evaluaciones_service.view).mockResolvedValue(errorResult(404, { codigo: "EVALUACION_NO_ENCONTRADA", message: "La evaluación no existe" }));
    renderWithClient(<EvaluacionView id={ASIGNADA.id} />);

    expect(await screen.findByText("La evaluación no existe")).toBeInTheDocument();
  });
});
