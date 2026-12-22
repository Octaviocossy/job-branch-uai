import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PreguntaIntento } from "@/models";
import { errorResult, okResult } from "@/test/api-error-fixture";
import { evaluacion, intento } from "@/test/evaluacion-fixture";
import { renderWithClient } from "@/test/test-utils";

vi.mock("@/services/evaluaciones.service", () => ({ evaluaciones_service: { intento: vi.fn(), responder: vi.fn(), entregar: vi.fn() } }));
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

import { evaluaciones_service } from "@/services/evaluaciones.service";
import { RendirEvaluacionView } from "./rendir-evaluacion-view";

const INTENTO = intento();
const ID = INTENTO.evaluacionId;
const [ELECCION, CODIGO] = INTENTO.preguntas as [PreguntaIntento, PreguntaIntento];
const DETALLE = `/evaluaciones/${ID}`;
const guardada = () => okResult({ fechaRespuesta: "2026-12-22T12:00:00.000Z", segundosRestantes: 2600 });

async function abrir() {
  renderWithClient(<RendirEvaluacionView id={ID} />);
  await screen.findByRole("heading", { name: "React avanzado" });
}

const escribir = (texto: string) => fireEvent.change(screen.getByRole("textbox", { name: "Tu código (TypeScript)" }), { target: { value: texto } });

describe("RendirEvaluacionView", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(evaluaciones_service.intento).mockResolvedValue(okResult(INTENTO));
    vi.mocked(evaluaciones_service.responder).mockResolvedValue(guardada());
    vi.mocked(evaluaciones_service.entregar).mockResolvedValue(okResult(evaluacion({ estado: "Corregida" })));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows the position, the clock and one question at a time", async () => {
    await abrir();

    expect(screen.getByText("Mercado Libre · Senior Frontend Engineer · v1.0")).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveTextContent("45:00");
    expect(screen.getByText("Progreso — 0 de 2 respondidas")).toBeInTheDocument();
    expect(screen.getByText("Pregunta 1 de 2 · Opción múltiple · React · 8 pts")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Anterior" })).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: "Siguiente" }));

    expect(screen.getByText("Pregunta 2 de 2 · Código · 12 pts")).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveValue("function debounce() {}");
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    expect(evaluaciones_service.responder).not.toHaveBeenCalled();
  });

  it("resumes with the saved answers", async () => {
    vi.mocked(evaluaciones_service.intento).mockResolvedValue(
      okResult(
        intento({
          preguntas: [
            { ...ELECCION, respuesta: "c2222222-2222-4222-8222-222222222222" },
            { ...CODIGO, respuesta: "const listo = true;" },
          ],
        }),
      ),
    );
    await abrir();

    expect(screen.getByRole("radio", { name: "useEffect" })).toBeChecked();
    expect(screen.getByText("Progreso — 2 de 2 respondidas")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Pregunta 2, respondida" }));
    expect(screen.getByRole("textbox")).toHaveValue("const listo = true;");
  });

  it("saves an option as it is chosen", async () => {
    await abrir();

    await userEvent.click(screen.getByRole("radio", { name: "useMemo" }));

    expect(evaluaciones_service.responder).toHaveBeenCalledExactlyOnceWith(ID, ELECCION.id, { contenido: "c1111111-1111-4111-8111-111111111111" });
    expect(await screen.findByText("Guardado hace 0 s")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pregunta 1, respondida" })).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveTextContent("43:20");
  });

  it("saves code a second after the last key", async () => {
    await abrir();
    await userEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    vi.useFakeTimers();

    escribir("const a");
    await act(() => vi.advanceTimersByTimeAsync(900));
    escribir("const a = 1;");
    await act(() => vi.advanceTimersByTimeAsync(900));
    expect(evaluaciones_service.responder).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(100));

    expect(evaluaciones_service.responder).toHaveBeenCalledExactlyOnceWith(ID, CODIGO.id, { contenido: "const a = 1;" });
  });

  it.each([
    ["leaving the field", () => fireEvent.blur(screen.getByRole("textbox"))],
    ["moving to another question", () => fireEvent.click(screen.getByRole("button", { name: "Anterior" }))],
  ])("saves code at once on %s", async (_caso, salir) => {
    await abrir();
    await userEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    vi.useFakeTimers();
    escribir("const b = 2;");

    await act(async () => {
      salir();
    });

    expect(evaluaciones_service.responder).toHaveBeenCalledExactlyOnceWith(ID, CODIGO.id, { contenido: "const b = 2;" });
  });

  it("says a save failed, keeps the text and retries it", async () => {
    vi.mocked(evaluaciones_service.responder).mockResolvedValueOnce(errorResult(500, {}));
    await abrir();
    await userEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    escribir("const c = 3;");
    fireEvent.blur(screen.getByRole("textbox"));

    expect(await screen.findByText("No se pudo guardar")).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveValue("const c = 3;");

    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByText("Guardado hace 0 s")).toBeInTheDocument();
    expect(evaluaciones_service.responder).toHaveBeenLastCalledWith(ID, CODIGO.id, { contenido: "const c = 3;" });
    expect(screen.queryByText("No se pudo guardar")).not.toBeInTheDocument();
  });

  it("says how many are blank and delivers only after confirming, with the pending code saved first", async () => {
    await abrir();
    await userEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    escribir("const d = 4;");
    await userEvent.click(screen.getByRole("button", { name: "Entregar evaluación" }));
    const dialogo = within(screen.getByRole("dialog"));

    expect(dialogo.getByText("Queda 1 pregunta sin responder. Una vez entregada no podés cambiar nada.")).toBeInTheDocument();
    expect(evaluaciones_service.entregar).not.toHaveBeenCalled();

    await userEvent.click(dialogo.getByRole("button", { name: "Entregar" }));

    await vi.waitFor(() => expect(replace).toHaveBeenCalledExactlyOnceWith(DETALLE));
    expect(evaluaciones_service.responder).toHaveBeenCalledExactlyOnceWith(ID, CODIGO.id, { contenido: "const d = 4;" });
    expect(vi.mocked(evaluaciones_service.responder).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(evaluaciones_service.entregar).mock.invocationCallOrder[0] ?? 0);
  });

  it("does not deliver while an answer cannot be saved", async () => {
    vi.mocked(evaluaciones_service.responder).mockResolvedValue(errorResult(500, {}));
    await abrir();
    await userEvent.click(screen.getByRole("radio", { name: "useMemo" }));
    await userEvent.click(screen.getByRole("button", { name: "Entregar evaluación" }));

    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Entregar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo guardar una respuesta.");
    expect(evaluaciones_service.entregar).not.toHaveBeenCalled();
  });

  it("goes to the detail when the time runs out, without delivering anything itself", async () => {
    vi.mocked(evaluaciones_service.intento).mockResolvedValue(okResult(intento({ segundosRestantes: 3 })));
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "performance"] });
    await abrir();
    expect(replace).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(3000);
    });

    expect(replace).toHaveBeenCalledExactlyOnceWith(DETALLE);
    expect(evaluaciones_service.entregar).not.toHaveBeenCalled();
  });

  it.each(["INTENTO_CERRADO", "TRANSICION_INVALIDA"])("goes to the detail when a save answers %s", async (codigo) => {
    vi.mocked(evaluaciones_service.responder).mockResolvedValue(errorResult(409, { codigo, message: "Terminó" }));
    await abrir();

    await userEvent.click(screen.getByRole("radio", { name: "useMemo" }));

    await vi.waitFor(() => expect(replace).toHaveBeenCalledExactlyOnceWith(DETALLE));
  });

  it("saves the pending code when the screen is left, and does not pull the Postulante back", async () => {
    vi.mocked(evaluaciones_service.responder).mockResolvedValue(errorResult(409, { codigo: "INTENTO_CERRADO", message: "Terminó" }));
    const { unmount } = renderWithClient(<RendirEvaluacionView id={ID} />);
    await userEvent.click(await screen.findByRole("button", { name: "Siguiente" }));
    escribir("const e = 5;");

    await act(async () => unmount());

    expect(evaluaciones_service.responder).toHaveBeenCalledExactlyOnceWith(ID, CODIGO.id, { contenido: "const e = 5;" });
    expect(replace).not.toHaveBeenCalled();
  });

  it("goes to the detail when there is no attempt left to read", async () => {
    vi.mocked(evaluaciones_service.intento).mockResolvedValue(errorResult(409, { codigo: "TRANSICION_INVALIDA", message: "Ya se entregó" }));
    renderWithClient(<RendirEvaluacionView id={ID} />);

    await vi.waitFor(() => expect(replace).toHaveBeenCalledExactlyOnceWith(DETALLE));
  });

  it("shows any other error", async () => {
    vi.mocked(evaluaciones_service.intento).mockResolvedValue(errorResult(404, { codigo: "EVALUACION_NO_ENCONTRADA", message: "La evaluación no existe" }));
    renderWithClient(<RendirEvaluacionView id={ID} />);

    expect(await screen.findByText("La evaluación no existe")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});
