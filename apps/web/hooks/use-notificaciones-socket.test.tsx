import { act, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { okResult } from "@/test/api-error-fixture";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { renderWithClient } from "@/test/test-utils";
import { setAuthToken } from "@/utilities/auth-token.utility";

const { io, socket } = vi.hoisted(() => {
  const socket = { on: vi.fn(), close: vi.fn() };

  return { io: vi.fn((_url: string, _options: { auth: (entregar: (datos: object) => void) => void }) => socket), socket };
});

vi.mock("socket.io-client", () => ({ io }));
vi.mock("@/services/notificaciones.service", () => ({ notificaciones_service: { noLeidas: vi.fn() } }));

import { useNoLeidas } from "@/hooks/use-no-leidas";
import { useNotificacionesSocket } from "@/hooks/use-notificaciones-socket";
import { notificaciones_service } from "@/services/notificaciones.service";

function Contador({ enabled = true }: { enabled?: boolean }) {
  useNotificacionesSocket(enabled);

  return <output>{useNoLeidas(enabled)}</output>;
}

function emitir(evento: string, valor?: unknown) {
  const escucha = socket.on.mock.calls.find(([nombre]) => nombre === evento)?.[1];
  act(() => escucha(valor));
}

describe("useNotificacionesSocket", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.clearAllMocks();
    setAuthToken("test-token");
    vi.mocked(notificaciones_service.noLeidas).mockResolvedValue(okResult({ noLeidas: 2 }));
  });

  it("shows the count the server pushes, without asking for it", async () => {
    renderWithClient(<Contador />);
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("2"));

    emitir("notificaciones:cambio", { noLeidas: 7 });

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("7"));
    expect(notificaciones_service.noLeidas).toHaveBeenCalledTimes(1);
  });

  it("authenticates with the token held at the time of each connection", () => {
    renderWithClient(<Contador />);
    const entregar = vi.fn();
    setAuthToken("newer-token");

    io.mock.calls[0]?.[1].auth(entregar);

    expect(entregar).toHaveBeenCalledWith({ token: "newer-token" });
  });

  it("asks again after connecting, for what was missed meanwhile", async () => {
    renderWithClient(<Contador />);
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("2"));

    emitir("connect");

    await waitFor(() => expect(notificaciones_service.noLeidas).toHaveBeenCalledTimes(2));
  });

  it("closes the socket when it goes away and opens none while disabled", () => {
    const { unmount } = renderWithClient(<Contador />);
    unmount();
    expect(socket.close).toHaveBeenCalledTimes(1);

    renderWithClient(<Contador enabled={false} />);
    expect(io).toHaveBeenCalledTimes(1);
  });
});
