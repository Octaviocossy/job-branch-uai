import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { okResult } from "@/test/api-error-fixture";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { ALL_POSTULANTE_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { clearAuthToken, setAuthToken } from "@/utilities/auth-token.utility";

const { io } = vi.hoisted(() => ({ io: vi.fn(() => ({ on: vi.fn(), close: vi.fn() })) }));

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

vi.mock("socket.io-client", () => ({ io }));
vi.mock("@/services/auth.service", () => ({
  auth_service: { me: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn() },
}));
vi.mock("@/services/notificaciones.service", () => ({ notificaciones_service: { noLeidas: vi.fn() } }));

import { MobileNav } from "@/components/mobile-nav";
import { Sidebar } from "@/components/sidebar";
import { useNoLeidas } from "@/hooks/use-no-leidas";
import { usePermissions } from "@/hooks/use-permissions";
import { auth_service } from "@/services/auth.service";
import { notificaciones_service } from "@/services/notificaciones.service";

/** Shows what the bar decides from, so that a test can wait for it instead of for a timeout. */
function CuentaDeNoLeidas() {
  const { can } = usePermissions();

  return <output>{useNoLeidas(can("notificacion.countUnread")) || ""}</output>;
}

/** Both containers of the menu, as the dashboard layout mounts them: jsdom applies no media query. */
async function openMenu() {
  const user = userEvent.setup();
  renderWithClient(
    <>
      <MobileNav />
      <Sidebar />
    </>,
  );
  await user.click(screen.getByRole("button", { name: "Abrir menú" }));
  const menu = within(screen.getByRole("dialog", { name: "Menú" }));
  await menu.findByRole("link", { name: "Ramas" });

  return { user, menu };
}

describe("MobileNav", () => {
  isolateLocalStorage();

  beforeEach(() => {
    io.mockClear();
    vi.mocked(auth_service.me).mockResolvedValue(okResult(sessionWith(ALL_POSTULANTE_CODES)));
    vi.mocked(notificaciones_service.noLeidas).mockResolvedValue(okResult({ noLeidas: 3 }));
    setAuthToken("test-token");
  });

  afterEach(() => {
    clearAuthToken();
  });

  it("shows the unread count while the menu is closed, as a way to the notifications", async () => {
    renderWithClient(<MobileNav />);

    expect(await screen.findByRole("link", { name: "3 sin leer" })).toHaveAttribute("href", "/notificaciones");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows no way to the notifications to a session that may not open them", async () => {
    vi.mocked(auth_service.me).mockResolvedValue(okResult(sessionWith(ALL_POSTULANTE_CODES.filter((code) => code !== "notificacion.list"))));
    renderWithClient(
      <>
        <MobileNav />
        <CuentaDeNoLeidas />
      </>,
    );

    // Once this shows the count, the session and the count have both arrived and the bar has rendered with them.
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("3"));
    expect(screen.queryByRole("link", { name: "3 sin leer" })).not.toBeInTheDocument();
  });

  it("opens the menu with the sections of the session", async () => {
    const { menu } = await openMenu();

    expect(menu.getByRole("link", { name: "Vacantes" })).toHaveAttribute("href", "/vacantes");
    expect(menu.getByRole("link", { name: "Notificaciones 3 sin leer" })).toBeInTheDocument();
    expect(menu.queryByRole("link", { name: "Publicaciones" })).not.toBeInTheDocument();
    expect(menu.getByRole("button", { name: /Cerrar sesión/i })).toBeInTheDocument();
  });

  it("closes once a section is chosen", async () => {
    const { user, menu } = await openMenu();

    await user.click(menu.getByRole("link", { name: "Ramas" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes with Escape and gives the focus back to its button", async () => {
    const { user } = await openMenu();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Abrir menú" })).toHaveFocus());
  });

  it("opens one notifications socket, with both containers of the menu mounted", async () => {
    await openMenu();

    await waitFor(() => expect(io).toHaveBeenCalled());
    expect(io).toHaveBeenCalledTimes(1);
  });
});
