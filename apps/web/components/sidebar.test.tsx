import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EResult } from "@/models";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { ADMINISTRADOR_CODES, ALL_POSTULANTE_CODES, RECRUITER_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { clearAuthToken, getAuthToken, setAuthToken } from "@/utilities/auth-token.utility";

const push = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push, replace: vi.fn() }),
}));

vi.mock("@/services/auth.service", () => ({
  auth_service: { me: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn() },
}));

vi.mock("@/hooks/use-notificaciones-socket", () => ({ useNotificacionesSocket: vi.fn() }));
vi.mock("@/services/notificaciones.service", () => ({ notificaciones_service: { noLeidas: vi.fn() } }));

import { Sidebar } from "@/components/sidebar";
import { useNotificacionesSocket } from "@/hooks/use-notificaciones-socket";
import { auth_service } from "@/services/auth.service";
import { notificaciones_service } from "@/services/notificaciones.service";

const POSTULANTE_SECTIONS = ["Dashboard", "Ramas", "Vacantes", "Evaluaciones", "Analítica", "Follow-up", "Perfiles CV", "Alertas", "Configuración"];

describe("Sidebar", () => {
  isolateLocalStorage();

  beforeEach(() => {
    push.mockReset();
    vi.mocked(notificaciones_service.noLeidas).mockReset();
    vi.mocked(auth_service.me).mockReset();
    vi.mocked(auth_service.logout).mockReset();
    vi.mocked(auth_service.logout).mockResolvedValue({ type: EResult.SUCCESS, value: undefined, status: 204 });
    vi.mocked(notificaciones_service.noLeidas).mockResolvedValue({ type: EResult.SUCCESS, value: { noLeidas: 0 }, status: 200 });
    setAuthToken("test-token");
  });

  afterEach(() => {
    clearAuthToken();
  });

  it("shows a Postulante its sections, without Publicaciones or Administración", async () => {
    vi.mocked(auth_service.me).mockResolvedValue({ type: EResult.SUCCESS, value: sessionWith(ALL_POSTULANTE_CODES), status: 200 });

    renderWithClient(<Sidebar />);

    for (const label of POSTULANTE_SECTIONS) {
      expect(await screen.findByRole("link", { name: label })).toBeInTheDocument();
    }
    expect(screen.queryByRole("link", { name: "Administración" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Publicaciones" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Banco de Tests" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Mis datos" })).not.toBeInTheDocument();
  });

  it("shows a Recruiter Publicaciones and Banco de Tests, and no Alertas", async () => {
    vi.mocked(auth_service.me).mockResolvedValue({ type: EResult.SUCCESS, value: sessionWith(RECRUITER_CODES), status: 200 });

    renderWithClient(<Sidebar />);

    expect(await screen.findByRole("link", { name: "Publicaciones" })).toHaveAttribute("href", "/publicaciones");
    expect(screen.getByRole("link", { name: "Banco de Tests" })).toHaveAttribute("href", "/plantillas");
    expect(screen.getByRole("link", { name: "Evaluaciones" })).toHaveAttribute("href", "/evaluaciones");
    expect(screen.getByRole("link", { name: "Mis datos" })).toHaveAttribute("href", "/configuracion/datos");
    expect(screen.queryByRole("link", { name: "Ramas (admin)" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Alertas" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Vacantes" })).not.toBeInTheDocument();
  });

  it("shows how many notifications are unread", async () => {
    vi.mocked(auth_service.me).mockResolvedValue({ type: EResult.SUCCESS, value: sessionWith(ALL_POSTULANTE_CODES), status: 200 });
    vi.mocked(notificaciones_service.noLeidas).mockResolvedValue({ type: EResult.SUCCESS, value: { noLeidas: 3 }, status: 200 });

    renderWithClient(<Sidebar />);

    expect(await screen.findByRole("link", { name: "Notificaciones 3 sin leer" })).toBeInTheDocument();
    expect(useNotificacionesSocket).toHaveBeenLastCalledWith(true);
  });

  it("shows only its three sections to an Administrador", async () => {
    vi.mocked(auth_service.me).mockResolvedValue({ type: EResult.SUCCESS, value: sessionWith(ADMINISTRADOR_CODES), status: 200 });

    renderWithClient(<Sidebar />);

    expect(await screen.findByRole("link", { name: "Administración" })).toHaveAttribute("href", "/admin/permisos");
    expect(screen.getByRole("link", { name: "Ramas (admin)" })).toHaveAttribute("href", "/admin/ramas");
    expect(screen.getByRole("link", { name: "Auditoría" })).toHaveAttribute("href", "/admin/auditoria");
    expect(screen.getAllByRole("link")).toHaveLength(3);
    expect(useNotificacionesSocket).toHaveBeenLastCalledWith(false);
    expect(notificaciones_service.noLeidas).not.toHaveBeenCalled();
  });

  it("renders no section while the session is loading", () => {
    vi.mocked(auth_service.me).mockReturnValue(new Promise(() => {}));

    renderWithClient(<Sidebar />);

    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  it("ends the server-side Sesion, then clears the token and goes to /signin", async () => {
    vi.mocked(auth_service.me).mockResolvedValue({ type: EResult.SUCCESS, value: sessionWith(ALL_POSTULANTE_CODES), status: 200 });

    const user = userEvent.setup();
    const { queryClient } = renderWithClient(<Sidebar />);
    queryClient.setQueryData(["applications"], "someone's");

    await user.click(await screen.findByRole("button", { name: /Cerrar sesión/i }));

    expect(auth_service.logout).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/signin");
    });
    expect(getAuthToken()).toBeNull();
    expect(queryClient.getQueryData(["applications"])).toBeUndefined();
  });
});
