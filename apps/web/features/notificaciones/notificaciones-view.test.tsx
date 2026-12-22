import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Notificacion } from "@/models";
import { okResult } from "@/test/api-error-fixture";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { ALL_POSTULANTE_CODES, RECRUITER_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { setAuthToken } from "@/utilities/auth-token.utility";
import { sumarDias } from "@/utilities/date.utility";

const push = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/services/auth.service", () => ({ auth_service: { me: vi.fn() } }));
vi.mock("@/services/notificaciones.service", () => ({
  notificaciones_service: { list: vi.fn(), noLeidas: vi.fn(), leerTodas: vi.fn(), abrir: vi.fn(), marcarNoLeida: vi.fn(), archivar: vi.fn() },
}));

import { auth_service } from "@/services/auth.service";
import { notificaciones_service } from "@/services/notificaciones.service";
import { NotificacionesView } from "./notificaciones-view";

const VACANTE: Notificacion = {
  id: "c1111111-1111-4111-8111-111111111111",
  tipo: "NUEVA_VACANTE",
  titulo: "Senior Frontend Engineer en Globant",
  mensaje: "Coincide con tu alerta React",
  fechaEmision: new Date().toISOString(),
  fechaLectura: null,
  estado: "Entregada",
  tipoOrigen: "Vacante",
  idOrigen: "11111111-1111-4111-8111-111111111111",
};
const RAMA: Notificacion = {
  ...VACANTE,
  id: "c2222222-2222-4222-8222-222222222222",
  tipo: "CAMBIO_ESTADO_RAMA",
  titulo: "Tu postulación avanzó a RRHH",
  estado: "Leída",
  tipoOrigen: "Rama",
  fechaEmision: sumarDias(new Date(), -3).toISOString(),
};

describe("NotificacionesView", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.resetAllMocks();
    setAuthToken("test-token");
    vi.mocked(auth_service.me).mockResolvedValue(okResult(sessionWith(ALL_POSTULANTE_CODES)));
    vi.mocked(notificaciones_service.noLeidas).mockResolvedValue(okResult({ noLeidas: 1 }));
    vi.mocked(notificaciones_service.list).mockResolvedValue(okResult({ items: [VACANTE, RAMA], siguiente: null }));
  });

  it("groups by date and opens the origin of a notification", async () => {
    const user = userEvent.setup();
    vi.mocked(notificaciones_service.abrir).mockResolvedValue(okResult({ notificacion: VACANTE, accesible: true }));
    renderWithClient(<NotificacionesView />);

    await screen.findByText(VACANTE.titulo);
    expect(screen.getByRole("heading", { name: "Hoy" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Esta semana" })).toBeInTheDocument();
    expect(screen.getAllByText("Sin leer")).toHaveLength(1);

    const boton = screen.getByRole("button", { name: /^Nueva vacante/ });
    await waitFor(() => expect(boton).toBeEnabled());
    await user.click(boton);

    expect(notificaciones_service.abrir).toHaveBeenCalledWith(VACANTE.id);
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/vacantes/${VACANTE.idOrigen}`));
  });

  it("opens the evaluation a notification is about", async () => {
    const user = userEvent.setup();
    const evaluacion: Notificacion = {
      ...VACANTE,
      id: "c3333333-3333-4333-8333-333333333333",
      tipo: "EVALUACION_PENDIENTE",
      titulo: "Tenés un test técnico para rendir",
      tipoOrigen: "Evaluacion",
      idOrigen: "e1111111-1111-4111-8111-111111111111",
    };
    vi.mocked(notificaciones_service.list).mockResolvedValue(okResult({ items: [evaluacion], siguiente: null }));
    vi.mocked(notificaciones_service.abrir).mockResolvedValue(okResult({ notificacion: evaluacion, accesible: true }));
    renderWithClient(<NotificacionesView />);

    const boton = await screen.findByRole("button", { name: /^Evaluación pendiente/ });
    await waitFor(() => expect(boton).toBeEnabled());
    await user.click(boton);

    await waitFor(() => expect(push).toHaveBeenCalledWith(`/evaluaciones/${evaluacion.idOrigen}`));
  });

  it("warns and stays when the origin is no longer accessible", async () => {
    const user = userEvent.setup();
    vi.mocked(notificaciones_service.abrir).mockResolvedValue(okResult({ notificacion: VACANTE, accesible: false }));
    renderWithClient(<NotificacionesView />);

    const boton = await screen.findByRole("button", { name: /^Nueva vacante/ });
    await waitFor(() => expect(boton).toBeEnabled());
    await user.click(boton);

    expect(await screen.findByRole("alert")).toHaveTextContent("ya no está disponible");
    expect(push).not.toHaveBeenCalled();
  });

  it("asks the API for the chosen view and type", async () => {
    const user = userEvent.setup();
    renderWithClient(<NotificacionesView />);

    await user.click(await screen.findByRole("button", { name: "No leídas (1)" }));
    await user.click(screen.getByRole("button", { name: "Mensajes" }));

    await waitFor(() => expect(notificaciones_service.list).toHaveBeenLastCalledWith({ vista: "no-leidas", tipo: "MENSAJE_RECIBIDO", antesDe: undefined }, expect.anything()));
  });

  it("loads the next page after the last one shown", async () => {
    const user = userEvent.setup();
    vi.mocked(notificaciones_service.list)
      .mockResolvedValueOnce(okResult({ items: [VACANTE], siguiente: VACANTE.id }))
      .mockResolvedValueOnce(okResult({ items: [RAMA], siguiente: null }));
    renderWithClient(<NotificacionesView />);

    await user.click(await screen.findByRole("button", { name: "Ver más" }));

    expect(await screen.findByText(RAMA.titulo)).toBeInTheDocument();
    expect(notificaciones_service.list).toHaveBeenLastCalledWith({ vista: "todas", tipo: undefined, antesDe: VACANTE.id }, expect.anything());
    expect(screen.queryByRole("button", { name: "Ver más" })).not.toBeInTheDocument();
  });

  it("archives, marks as unread and marks all as read", async () => {
    const user = userEvent.setup();
    vi.mocked(notificaciones_service.archivar).mockResolvedValue(okResult(VACANTE));
    vi.mocked(notificaciones_service.marcarNoLeida).mockResolvedValue(okResult(RAMA));
    vi.mocked(notificaciones_service.leerTodas).mockResolvedValue(okResult({ noLeidas: 0 }));
    renderWithClient(<NotificacionesView />);

    await user.click(await screen.findByRole("button", { name: `Archivar: ${VACANTE.titulo}` }));
    await user.click(screen.getByRole("button", { name: `Marcar como no leída: ${RAMA.titulo}` }));
    await user.click(screen.getByRole("button", { name: "Marcar todas como leídas" }));

    expect(notificaciones_service.archivar).toHaveBeenCalledWith(VACANTE.id);
    expect(notificaciones_service.marcarNoLeida).toHaveBeenCalledWith(RAMA.id);
    expect(notificaciones_service.leerTodas).toHaveBeenCalledTimes(1);
  });

  it("says so when there is nothing new", async () => {
    vi.mocked(notificaciones_service.list).mockResolvedValue(okResult({ items: [], siguiente: null }));
    renderWithClient(<NotificacionesView />);

    expect(await screen.findByText("No tenés notificaciones nuevas")).toBeInTheDocument();
  });

  it("offers a Recruiter no filter for new vacancies", async () => {
    vi.mocked(auth_service.me).mockResolvedValue(okResult(sessionWith(RECRUITER_CODES)));
    renderWithClient(<NotificacionesView />);

    await screen.findByRole("link", { name: "Preferencias" });
    expect(screen.queryByRole("button", { name: "Vacantes" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ramas" })).toBeInTheDocument();
  });
});
