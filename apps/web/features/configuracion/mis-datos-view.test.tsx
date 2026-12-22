import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EResult, type MisDatos } from "@/models";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { RECRUITER_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { clearAuthToken, setAuthToken } from "@/utilities/auth-token.utility";

vi.mock("@/services/personas.service", () => ({ personas_service: { me: vi.fn(), updateMe: vi.fn() } }));
vi.mock("@/services/auth.service", () => ({
  auth_service: { me: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn() },
}));

import { MisDatosView } from "@/features/configuracion/mis-datos-view";
import { auth_service } from "@/services/auth.service";
import { personas_service } from "@/services/personas.service";

const DATOS: MisDatos = {
  usuarioId: "11111111-1111-4111-8111-111111111111",
  nombre: "Grace Hopper",
  email: "grace@example.com",
  linkedin: "https://www.linkedin.com/in/grace",
};

describe("MisDatosView", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.mocked(auth_service.me)
      .mockReset()
      .mockResolvedValue({ type: EResult.SUCCESS, value: sessionWith(RECRUITER_CODES), status: 200 });
    vi.mocked(personas_service.me).mockReset().mockResolvedValue({ type: EResult.SUCCESS, value: DATOS, status: 200 });
    vi.mocked(personas_service.updateMe).mockReset().mockResolvedValue({ type: EResult.SUCCESS, value: DATOS, status: 200 });
    setAuthToken("test-token");
  });

  afterEach(() => {
    clearAuthToken();
  });

  async function escribir(linkedin: string) {
    const user = userEvent.setup();
    renderWithClient(<MisDatosView />);
    const guardar = await screen.findByRole("button", { name: "Guardar" });
    const campo = screen.getByRole("textbox", { name: "LinkedIn" });

    await user.clear(campo);
    if (linkedin) await user.type(campo, linkedin);
    await user.click(guardar);
  }

  it("shows the name and the email of the account, which are not edited here", async () => {
    renderWithClient(<MisDatosView />);

    expect(await screen.findByRole("textbox", { name: "Nombre" })).toBeDisabled();
    expect(screen.getByRole("textbox", { name: "Email" })).toHaveValue("grace@example.com");
    expect(screen.getByRole("textbox", { name: "LinkedIn" })).toHaveValue("https://www.linkedin.com/in/grace");
  });

  it("saves the LinkedIn that was typed", async () => {
    await escribir("https://www.linkedin.com/in/amazing-grace");

    expect(await screen.findByRole("status")).toHaveTextContent("Guardaste tus datos");
    expect(personas_service.updateMe).toHaveBeenCalledWith({ linkedin: "https://www.linkedin.com/in/amazing-grace" });
  });

  it("sends null when the field is emptied", async () => {
    await escribir("");

    await waitFor(() => expect(personas_service.updateMe).toHaveBeenCalledWith({ linkedin: null }));
  });

  it("refuses an http address without calling the API", async () => {
    await escribir("http://www.linkedin.com/in/grace");

    expect(await screen.findByText("Ingresá una dirección https de linkedin.com")).toBeInTheDocument();
    expect(personas_service.updateMe).not.toHaveBeenCalled();
  });
});
