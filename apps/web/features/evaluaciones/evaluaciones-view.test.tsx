import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { errorResult, okResult } from "@/test/api-error-fixture";
import { evaluacion } from "@/test/evaluacion-fixture";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { renderWithClient } from "@/test/test-utils";
import { formatearFechaHora } from "@/utilities/date.utility";

vi.mock("@/services/evaluaciones.service", () => ({ evaluaciones_service: { list: vi.fn() } }));

import { evaluaciones_service } from "@/services/evaluaciones.service";
import { EvaluacionesView } from "./evaluaciones-view";

const PROPIA = evaluacion();
const A_CARGO = evaluacion({ id: "e2222222-2222-4222-8222-222222222222", estado: "PendienteRevision", puedeCorregir: true, postulante: "Alan Turing" });

const filas = () => within(screen.getByRole("list", { name: "Evaluaciones" })).getAllByRole("listitem");

describe("EvaluacionesView", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(evaluaciones_service.list).mockResolvedValue(okResult([PROPIA, A_CARGO]));
  });

  it("lists each evaluation with its test, position, deadline and state, linked to its detail", async () => {
    renderWithClient(<EvaluacionesView />);

    const links = await screen.findAllByRole("link", { name: "React avanzado v1.0" });
    expect(links.map((link) => link.getAttribute("href"))).toEqual([`/evaluaciones/${PROPIA.id}`, `/evaluaciones/${A_CARGO.id}`]);
    const [propia] = filas();
    expect(propia).toHaveTextContent("Senior Frontend Engineer · Mercado Libre");
    expect(propia).toHaveTextContent(`Fecha límite: ${formatearFechaHora(new Date(PROPIA.fechaLimite))}`);
    expect(propia).toHaveTextContent("Asignada");
    expect(evaluaciones_service.list).toHaveBeenCalledWith(undefined, expect.anything());
  });

  it("names the Postulante instead of the company to whoever corrects the test", async () => {
    renderWithClient(<EvaluacionesView />);

    await screen.findByRole("list", { name: "Evaluaciones" });
    const [, aCargo] = filas();
    expect(aCargo).toHaveTextContent("Senior Frontend Engineer · Alan Turing");
    expect(aCargo).not.toHaveTextContent("Mercado Libre");
    expect(aCargo).toHaveTextContent("Pendiente de revisión");
  });

  it("says there are none", async () => {
    vi.mocked(evaluaciones_service.list).mockResolvedValue(okResult([]));
    renderWithClient(<EvaluacionesView />);

    expect(await screen.findByText("Todavía no hay evaluaciones.")).toBeInTheDocument();
  });

  it("shows the server's error", async () => {
    vi.mocked(evaluaciones_service.list).mockResolvedValue(errorResult(500, {}));
    renderWithClient(<EvaluacionesView />);

    expect(await screen.findByText("Error del servidor. Volvé a intentarlo más tarde.")).toBeInTheDocument();
  });
});
