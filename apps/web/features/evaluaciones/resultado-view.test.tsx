import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { errorResult, okResult } from "@/test/api-error-fixture";
import { evaluacion, resultado } from "@/test/evaluacion-fixture";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { ALL_POSTULANTE_CODES, RECRUITER_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { setAuthToken } from "@/utilities/auth-token.utility";

vi.mock("@/services/auth.service", () => ({ auth_service: { me: vi.fn() } }));
vi.mock("@/services/evaluaciones.service", () => ({ evaluaciones_service: { resultado: vi.fn() } }));

import { auth_service } from "@/services/auth.service";
import { evaluaciones_service } from "@/services/evaluaciones.service";
import { ResultadoView } from "./resultado-view";

const RESULTADO = resultado();
const { id, ramaId } = RESULTADO.evaluacion;
const SIN_TECNOLOGIA = "Las preguntas de este test no declaran tecnología: solo hay un puntaje global.";

describe("ResultadoView", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.resetAllMocks();
    setAuthToken("test-token");
    vi.mocked(auth_service.me).mockResolvedValue(okResult(sessionWith(ALL_POSTULANTE_CODES)));
    vi.mocked(evaluaciones_service.resultado).mockResolvedValue(okResult(RESULTADO));
  });

  const tarjeta = (titulo: string) => screen.getByText(titulo).parentElement;

  it("names the test and shows the score, the verdict, the gaps and the note", async () => {
    renderWithClient(<ResultadoView id={id} />);

    expect(await screen.findByRole("heading", { name: "Resultado de la evaluación" })).toBeInTheDocument();
    expect(screen.getByText(/React avanzado v1\.0 · Mercado Libre · Senior Frontend Engineer · corregida el 23 dic/)).toBeInTheDocument();
    expect(tarjeta("Puntaje final")).toHaveTextContent("15 / 20");
    expect(tarjeta("Puntaje final")).toHaveTextContent("corte de aprobación: 12");
    expect(tarjeta("Veredicto")).toHaveTextContent("Aprobada");
    expect(tarjeta("Tecnologías con brecha")).toHaveTextContent("1");
    expect(screen.getByText("El veredicto es inmutable. Una revisión requiere asignar una nueva evaluación.")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Ver timeline de la rama" })).toHaveAttribute("href", `/branches/${ramaId}`);
    expect(evaluaciones_service.resultado).toHaveBeenCalledWith(id, expect.any(AbortSignal));
  });

  it("says in words which technology is approved and which is a gap, with its percentage and points", async () => {
    renderWithClient(<ResultadoView id={id} />);

    const [react, typescript] = await screen.findAllByRole("listitem");
    expect(within(react as HTMLElement).getByText("React")).toBeInTheDocument();
    expect(react).toHaveTextContent("90% · 9/10");
    expect(within(react as HTMLElement).getByText("Aprobada")).toBeInTheDocument();
    // 5 of 9 is 55.5%: rounded down.
    expect(within(typescript as HTMLElement).getByText("TypeScript")).toBeInTheDocument();
    expect(typescript).toHaveTextContent("55% · 5/9");
    expect(within(typescript as HTMLElement).getByText("Brecha")).toBeInTheDocument();
    expect(screen.queryByText(SIN_TECNOLOGIA)).not.toBeInTheDocument();
  });

  it("tells the Postulante what the result moves on their profile and in their analytics", async () => {
    renderWithClient(<ResultadoView id={id} />);

    expect(await screen.findByText("Impacto en ROI")).toBeInTheDocument();
    expect(tarjeta("Impacto en ROI")).toHaveTextContent("+12,5%");
    expect(tarjeta("Impacto en ROI")).toHaveTextContent("perfil v2.1 — React");
    expect(screen.getByRole("heading", { name: "Impacto en el análisis" })).toBeInTheDocument();
    expect(screen.getByText("React: medida y aprobada")).toHaveRole("listitem");
    expect(screen.getByText("TypeScript: medida por debajo del corte")).toBeInTheDocument();
    expect(screen.getByText("En tu analítica cuenta la medición más reciente de cada tecnología, por encima de los rechazos y del feedback.")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Ver heatmap completo" })).toHaveAttribute("href", "/analytics");
  });

  it("says there is no change when the ROI stays as it was", async () => {
    vi.mocked(evaluaciones_service.resultado).mockResolvedValue(okResult(resultado({ impacto: { perfil: "v2.1 — React", antes: 0.5, despues: 0.5 } })));
    renderWithClient(<ResultadoView id={id} />);

    expect(await screen.findByText("Impacto en ROI")).toBeInTheDocument();
    expect(tarjeta("Impacto en ROI")).toHaveTextContent("Sin cambios");
  });

  it("shows the Recruiter no impact", async () => {
    vi.mocked(auth_service.me).mockResolvedValue(okResult(sessionWith(RECRUITER_CODES)));
    vi.mocked(evaluaciones_service.resultado).mockResolvedValue(okResult(resultado({ impacto: null })));
    renderWithClient(<ResultadoView id={id} />);

    expect(await screen.findByRole("heading", { name: "Resultado de la evaluación" })).toBeInTheDocument();
    expect(screen.queryByText("Impacto en ROI")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Impacto en el análisis" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Ver heatmap completo" })).not.toBeInTheDocument();
  });

  it("warns that there is only an overall score when no question declares a technology", async () => {
    vi.mocked(evaluaciones_service.resultado).mockResolvedValue(
      okResult(
        resultado({
          evaluacion: evaluacion({ estado: "Corregida", fechaVeredicto: "2026-12-23T15:00:00.000Z", puntajeObtenido: 4, aprobada: false }),
          tecnologias: [],
          impacto: null,
        }),
      ),
    );
    renderWithClient(<ResultadoView id={id} />);

    expect(await screen.findByText(SIN_TECNOLOGIA)).toBeInTheDocument();
    expect(tarjeta("Puntaje final")).toHaveTextContent("4 / 20");
    expect(tarjeta("Veredicto")).toHaveTextContent("Desaprobada");
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
  });

  it("shows the server's error and the way back", async () => {
    vi.mocked(evaluaciones_service.resultado).mockResolvedValue(errorResult(409, { codigo: "RESULTADO_NO_DISPONIBLE", message: "Todavía no hay un resultado para mostrar" }));
    renderWithClient(<ResultadoView id={id} />);

    expect(await screen.findByText("Todavía no hay un resultado para mostrar")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Volver a la evaluación" })).toHaveAttribute("href", `/evaluaciones/${id}`);
  });
});
