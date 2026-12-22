import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { errorResult, okResult } from "@/test/api-error-fixture";
import { evaluacion } from "@/test/evaluacion-fixture";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { ALL_POSTULANTE_CODES, RECRUITER_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { setAuthToken } from "@/utilities/auth-token.utility";

vi.mock("@/services/auth.service", () => ({ auth_service: { me: vi.fn() } }));
vi.mock("@/services/evaluaciones.service", () => ({ evaluaciones_service: { view: vi.fn(), iniciar: vi.fn() } }));
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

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

  const START = "Tenés 45 minutos y un solo intento. El tiempo sigue corriendo aunque cierres la página.";

  async function abrirComienzo(fechaLimite: Date) {
    vi.mocked(evaluaciones_service.view).mockResolvedValue(okResult(evaluacion({ fechaLimite: fechaLimite.toISOString() })));
    renderWithClient(<EvaluacionView id={ASIGNADA.id} />);
    await userEvent.click(await screen.findByRole("button", { name: "Comenzar" }));

    return within(screen.getByRole("dialog"));
  }

  it("names the time before starting, and takes the Postulante to the attempt", async () => {
    vi.mocked(evaluaciones_service.iniciar).mockResolvedValue(okResult(evaluacion({ estado: "EnCurso" })));
    const dialogo = await abrirComienzo(new Date(Date.now() + 24 * 60 * 60_000));

    expect(dialogo.getByText(START)).toBeInTheDocument();
    expect(evaluaciones_service.iniciar).not.toHaveBeenCalled();

    await userEvent.click(dialogo.getByRole("button", { name: "Comenzar" }));

    expect(evaluaciones_service.iniciar).toHaveBeenCalledExactlyOnceWith(ASIGNADA.id);
    expect(push).toHaveBeenCalledWith(`/evaluaciones/${ASIGNADA.id}/rendir`);
  });

  it("adds that the deadline comes before the duration runs out", async () => {
    const fechaLimite = new Date(Date.now() + 10 * 60_000);
    const hora = `${String(fechaLimite.getHours()).padStart(2, "0")}:${String(fechaLimite.getMinutes()).padStart(2, "0")}`;

    const dialogo = await abrirComienzo(fechaLimite);

    expect(dialogo.getByText(`${START} La fecha límite llega antes: vas a tener hasta las ${hora}.`)).toBeInTheDocument();
  });

  it("stays and says why a test could not start", async () => {
    vi.mocked(evaluaciones_service.iniciar).mockResolvedValue(errorResult(409, { codigo: "INTENTO_CERRADO", message: "El plazo venció: ya no podés iniciar este test" }));
    const dialogo = await abrirComienzo(new Date(Date.now() + 24 * 60 * 60_000));

    await userEvent.click(dialogo.getByRole("button", { name: "Comenzar" }));

    expect(await dialogo.findByRole("alert")).toHaveTextContent("El plazo venció: ya no podés iniciar este test");
    expect(push).not.toHaveBeenCalled();
  });

  it("leads back to the attempt in progress", async () => {
    vi.mocked(evaluaciones_service.view).mockResolvedValue(okResult(evaluacion({ estado: "EnCurso" })));
    renderWithClient(<EvaluacionView id={ASIGNADA.id} />);

    expect(await screen.findByRole("link", { name: "Continuar" })).toHaveAttribute("href", `/evaluaciones/${ASIGNADA.id}/rendir`);
    expect(screen.queryByRole("button", { name: "Comenzar" })).not.toBeInTheDocument();
  });

  it.each(["Asignada", "EnCurso"] as const)("offers no attempt of one %s to who corrects it", async (estado) => {
    vi.mocked(evaluaciones_service.view).mockResolvedValue(okResult(evaluacion({ estado, puedeCorregir: true })));
    renderWithClient(<EvaluacionView id={ASIGNADA.id} />);

    expect(await screen.findByRole("link", { name: "Ver rama" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Comenzar" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Continuar" })).not.toBeInTheDocument();
  });

  it("tells the Postulante that code waits to be corrected", async () => {
    vi.mocked(evaluaciones_service.view).mockResolvedValue(okResult(evaluacion({ estado: "PendienteRevision" })));
    renderWithClient(<EvaluacionView id={ASIGNADA.id} />);

    expect(await screen.findByText("Entregada. Falta que el recruiter corrija los ítems de código.")).toBeInTheDocument();
  });

  it.each([
    ["the Postulante", false, true, "Aprobada · 16 de 20 puntos"],
    ["who corrects it", true, false, "Desaprobada · 16 de 20 puntos"],
  ])("shows %s the verdict and the score", async (_quien, puedeCorregir, aprobada, texto) => {
    vi.mocked(evaluaciones_service.view).mockResolvedValue(
      okResult(evaluacion({ estado: "Corregida", fechaVeredicto: "2026-12-23T10:00:00.000Z", puntajeObtenido: 16, aprobada, puedeCorregir })),
    );
    renderWithClient(<EvaluacionView id={ASIGNADA.id} />);

    const veredicto = await screen.findByText(aprobada ? "Aprobada" : "Desaprobada");
    expect(veredicto.parentElement).toHaveTextContent(texto);
  });

  it.each([
    ["Corregir", "PendienteRevision", null],
    ["Ver corrección", "Corregida", "2026-12-23T10:00:00.000Z"],
  ] as const)("offers who corrects it to %s", async (nombre, estado, fechaVeredicto) => {
    vi.mocked(auth_service.me).mockResolvedValue(okResult(sessionWith(RECRUITER_CODES)));
    vi.mocked(evaluaciones_service.view).mockResolvedValue(okResult(evaluacion({ estado, fechaVeredicto, puedeCorregir: true })));
    renderWithClient(<EvaluacionView id={ASIGNADA.id} />);

    expect(await screen.findByRole("link", { name: nombre })).toHaveAttribute("href", `/evaluaciones/${ASIGNADA.id}/correccion`);
  });

  it.each([
    ["the Postulante", ALL_POSTULANTE_CODES, false, "Corregida"],
    ["who corrects it", RECRUITER_CODES, true, "Corregida"],
    ["whoever reads one archived after its verdict", ALL_POSTULANTE_CODES, false, "Archivada"],
  ] as const)("offers %s the result once there is a verdict", async (_quien, codigos, puedeCorregir, estado) => {
    vi.mocked(auth_service.me).mockResolvedValue(okResult(sessionWith([...codigos])));
    vi.mocked(evaluaciones_service.view).mockResolvedValue(okResult(evaluacion({ estado, fechaVeredicto: "2026-12-23T10:00:00.000Z", puedeCorregir })));
    renderWithClient(<EvaluacionView id={ASIGNADA.id} />);

    expect(await screen.findByRole("link", { name: "Ver resultado" })).toHaveAttribute("href", `/evaluaciones/${ASIGNADA.id}/resultado`);
  });

  it("offers no result without a verdict", async () => {
    vi.mocked(evaluaciones_service.view).mockResolvedValue(okResult(evaluacion({ estado: "PendienteRevision" })));
    renderWithClient(<EvaluacionView id={ASIGNADA.id} />);

    expect(await screen.findByRole("link", { name: "Ver rama" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Ver resultado" })).not.toBeInTheDocument();
  });

  it("offers the Postulante no correction", async () => {
    vi.mocked(evaluaciones_service.view).mockResolvedValue(okResult(evaluacion({ estado: "PendienteRevision" })));
    renderWithClient(<EvaluacionView id={ASIGNADA.id} />);

    expect(await screen.findByRole("link", { name: "Ver rama" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Corregir" })).not.toBeInTheDocument();
  });

  it("shows the server's error", async () => {
    vi.mocked(evaluaciones_service.view).mockResolvedValue(errorResult(404, { codigo: "EVALUACION_NO_ENCONTRADA", message: "La evaluación no existe" }));
    renderWithClient(<EvaluacionView id={ASIGNADA.id} />);

    expect(await screen.findByText("La evaluación no existe")).toBeInTheDocument();
  });
});
