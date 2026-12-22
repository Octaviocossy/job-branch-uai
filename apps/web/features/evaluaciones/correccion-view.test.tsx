import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Correccion } from "@/models";
import { errorResult, okResult } from "@/test/api-error-fixture";
import { correccion, evaluacion } from "@/test/evaluacion-fixture";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { RECRUITER_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { setAuthToken } from "@/utilities/auth-token.utility";

vi.mock("@/services/auth.service", () => ({ auth_service: { me: vi.fn() } }));
vi.mock("@/services/evaluaciones.service", () => ({ evaluaciones_service: { correccion: vi.fn(), calificar: vi.fn(), emitirVeredicto: vi.fn() } }));

import { auth_service } from "@/services/auth.service";
import { evaluaciones_service } from "@/services/evaluaciones.service";
import { CorreccionView } from "./correccion-view";

const PENDIENTE = correccion();
const ID = PENDIENTE.evaluacion.id;
const ITEM = PENDIENTE.items[0] as Correccion["items"][number];
const CORREGIDO = correccion({
  puntajeParcial: 17,
  items: [{ ...ITEM, correccion: { puntaje: 9, observaciones: "No cancela la anterior", evaluador: "Bruno Sosa", fecha: "2026-12-22T13:00:00.000Z" } }],
});
const item = () => within(screen.getByRole("region", { name: "Ítem 1" }));
const emitir = () => screen.findByRole("button", { name: "Emitir veredicto" });

describe("CorreccionView", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.resetAllMocks();
    setAuthToken("test-token");
    vi.mocked(auth_service.me).mockResolvedValue(okResult(sessionWith(RECRUITER_CODES)));
    vi.mocked(evaluaciones_service.correccion).mockResolvedValue(okResult(PENDIENTE));
  });

  it("shows what was scored, the item to score and no verdict yet", async () => {
    renderWithClient(<CorreccionView id={ID} />);

    expect(await screen.findByRole("heading", { name: "Corrección — Ada Lovelace" })).toBeInTheDocument();
    expect(screen.getByText("8 / 8")).toBeInTheDocument();
    expect(screen.getByText("1 pendiente de revisión")).toBeInTheDocument();
    expect(screen.getByText("8 / 20")).toBeInTheDocument();
    expect(screen.getByText("sobre un corte de 12")).toBeInTheDocument();
    expect(item().getByText("Pendiente")).toBeInTheDocument();
    expect(item().getByText(ITEM.contenido)).toBeInTheDocument();
    expect(item().getByText(ITEM.rubrica)).toBeInTheDocument();
    expect(await emitir()).toBeDisabled();
  });

  it("saves the draft of an item, and lets the verdict be issued only with nothing unsaved", async () => {
    const user = userEvent.setup();
    vi.mocked(evaluaciones_service.calificar).mockImplementation(async () => {
      vi.mocked(evaluaciones_service.correccion).mockResolvedValue(okResult(CORREGIDO));
      return okResult(CORREGIDO);
    });
    renderWithClient(<CorreccionView id={ID} />);

    await user.type(await screen.findByLabelText("Puntaje asignado"), "9");
    await user.type(screen.getByLabelText("Observaciones"), "No cancela la anterior  ");
    await user.click(item().getByRole("button", { name: "Guardar borrador" }));

    expect(await item().findByText("Corregido")).toBeInTheDocument();
    expect(evaluaciones_service.calificar).toHaveBeenCalledWith(ID, ITEM.respuestaId, { puntaje: 9, observaciones: "No cancela la anterior" });
    expect(item().getByText(/Corregido por Bruno Sosa el/)).toBeInTheDocument();
    expect(await emitir()).toBeEnabled();

    await user.type(screen.getByLabelText("Observaciones"), " y nada más");

    expect(await emitir()).toBeDisabled();
    expect(screen.getByText("Hay cambios sin guardar.")).toBeInTheDocument();
  });

  it("shows on its item the range a refused score had to be in", async () => {
    const user = userEvent.setup();
    vi.mocked(evaluaciones_service.calificar).mockResolvedValue(errorResult(400, { codigo: "PUNTAJE_FUERA_DE_RANGO", message: "El puntaje tiene que estar entre 0 y 12" }));
    renderWithClient(<CorreccionView id={ID} />);

    await user.type(await screen.findByLabelText("Puntaje asignado"), "13");
    await user.type(screen.getByLabelText("Observaciones"), "Muy bien");
    await user.click(item().getByRole("button", { name: "Guardar borrador" }));

    expect(await item().findByRole("alert")).toHaveTextContent("El puntaje tiene que estar entre 0 y 12");
  });

  it.each([
    ["no score", "", "Muy bien", "El puntaje tiene que ser un número entero entre 0 y 12"],
    ["no observations", "5", "", "Escribí las observaciones"],
  ])("sends nothing with %s", async (_caso, puntaje, observaciones, mensaje) => {
    const user = userEvent.setup();
    renderWithClient(<CorreccionView id={ID} />);
    const campo = await screen.findByLabelText("Puntaje asignado");

    if (puntaje) await user.type(campo, puntaje);
    if (observaciones) await user.type(screen.getByLabelText("Observaciones"), observaciones);
    await user.click(item().getByRole("button", { name: "Guardar borrador" }));

    expect(item().getByRole("alert")).toHaveTextContent(mensaje);
    expect(evaluaciones_service.calificar).not.toHaveBeenCalled();
  });

  it("confirms the verdict with the outcome it will have", async () => {
    const user = userEvent.setup();
    vi.mocked(evaluaciones_service.correccion).mockResolvedValue(okResult(CORREGIDO));
    vi.mocked(evaluaciones_service.emitirVeredicto).mockResolvedValue(okResult(evaluacion({ estado: "Corregida" })));
    renderWithClient(<CorreccionView id={ID} />);

    await user.click(await emitir());
    const dialogo = within(screen.getByRole("dialog"));
    expect(dialogo.getByText("El veredicto es inmutable: después no se puede corregir nada. Aprueba con 17 de 20 puntos.")).toBeInTheDocument();
    await user.click(dialogo.getByRole("button", { name: "Emitir veredicto" }));

    expect(evaluaciones_service.emitirVeredicto).toHaveBeenCalledWith(ID);
  });

  it("is read-only once there is a verdict", async () => {
    const corregida = { ...CORREGIDO.evaluacion, estado: "Corregida" as const, fechaVeredicto: "2026-12-22T14:00:00.000Z", puntajeObtenido: 17, aprobada: true };
    vi.mocked(evaluaciones_service.correccion).mockResolvedValue(okResult({ ...CORREGIDO, evaluacion: corregida }));
    renderWithClient(<CorreccionView id={ID} />);

    expect(await screen.findByText("Aprobada")).toBeInTheDocument();
    expect(item().getByText("No cancela la anterior")).toBeInTheDocument();
    expect(item().getByText("9 / 12")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("says why there is nothing to correct", async () => {
    vi.mocked(evaluaciones_service.correccion).mockResolvedValue(
      errorResult(409, { codigo: "TRANSICION_INVALIDA", message: "No se puede corregir una evaluación en estado Asignada" }),
    );
    renderWithClient(<CorreccionView id={ID} />);

    expect(await screen.findByText("No se puede corregir una evaluación en estado Asignada")).toBeInTheDocument();
  });
});
