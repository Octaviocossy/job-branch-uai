import type { Server, Socket } from "socket.io";
import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../test/setup/doubles";
import type { JwtService } from "../../../shared/auth/jwt.service";
import type { ValidarSesionUseCase } from "../../auth/application/use-cases/validar-sesion.use-case";
import { EVENTO_CAMBIO, NotificacionesGateway } from "./notificaciones.gateway";

const makeSocket = (token?: unknown) => ({ handshake: { auth: { token } }, join: vi.fn(), disconnect: vi.fn(), emit: vi.fn() });

function setup({ vigente = true, permitido = true } = {}) {
  const jwt = {
    verify: vi.fn((token: string) => {
      if (token !== "valido") {
        throw new Error("bad token");
      }

      return { sub: "u1" };
    }),
  } as unknown as JwtService;
  const validar = { execute: vi.fn().mockResolvedValue(vigente ? { sesionId: "s1", contexto: { tienePermiso: () => permitido } } : null) } as unknown as ValidarSesionUseCase;

  return new NotificacionesGateway(jwt, validar, makeLogger());
}

describe("NotificacionesGateway", () => {
  it("puts an authenticated socket in its user's room", async () => {
    const socket = makeSocket("valido");

    await setup().handleConnection(socket as unknown as Socket);

    expect(socket.join).toHaveBeenCalledExactlyOnceWith("usuario:u1");
    expect(socket.disconnect).not.toHaveBeenCalled();
  });

  it.each([
    ["no token", undefined, {}],
    ["an invalid token", "falso", {}],
    ["an ended Sesion", "valido", { vigente: false }],
    ["no permission", "valido", { permitido: false }],
  ])("disconnects a socket with %s", async (_caso, token, opciones) => {
    const socket = makeSocket(token);

    await setup(opciones).handleConnection(socket as unknown as Socket);

    expect(socket.disconnect).toHaveBeenCalledWith(true);
    expect(socket.join).not.toHaveBeenCalled();
  });

  it("sends the count to live Sesiones only", async () => {
    const vivo = makeSocket("valido");
    const cerrado = makeSocket("falso");
    const gateway = setup();
    Object.assign(gateway, { servidor: { in: () => ({ fetchSockets: async () => [vivo, cerrado] }) } as unknown as Server });

    await gateway.avisar("u1", 2);

    expect(vivo.emit).toHaveBeenCalledWith(EVENTO_CAMBIO, { noLeidas: 2 });
    expect(cerrado.emit).not.toHaveBeenCalled();
    expect(cerrado.disconnect).toHaveBeenCalledWith(true);
  });
});
