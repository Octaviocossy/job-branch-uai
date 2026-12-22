import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PreferenciaNotificacion } from "@/models";
import { okResult } from "@/test/api-error-fixture";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { RECRUITER_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { setAuthToken } from "@/utilities/auth-token.utility";

vi.mock("@/services/auth.service", () => ({ auth_service: { me: vi.fn() } }));
vi.mock("@/services/notificaciones.service", () => ({
  notificaciones_service: { verPreferencias: vi.fn(), guardarPreferencias: vi.fn(), restablecerPreferencias: vi.fn() },
}));

import { auth_service } from "@/services/auth.service";
import { notificaciones_service } from "@/services/notificaciones.service";
import { PreferenciasView } from "./preferencias-view";

const PREFERENCIAS: PreferenciaNotificacion[] = [
  { tipo: "RECORDATORIO_SEGUIMIENTO", habilitada: true, recibirEmail: false, obligatoria: true },
  { tipo: "MENSAJE_RECIBIDO", habilitada: true, recibirEmail: false, obligatoria: false },
];

describe("PreferenciasView", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.resetAllMocks();
    setAuthToken("test-token");
    vi.mocked(auth_service.me).mockResolvedValue(okResult(sessionWith(RECRUITER_CODES)));
    vi.mocked(notificaciones_service.verPreferencias).mockResolvedValue(okResult(PREFERENCIAS));
  });

  it("locks a mandatory type but lets its email change, and confirms what was saved", async () => {
    const user = userEvent.setup();
    vi.mocked(notificaciones_service.guardarPreferencias).mockImplementation(async (input) => okResult(input.map((preferencia) => ({ ...preferencia, obligatoria: false }))));
    renderWithClient(<PreferenciasView />);

    expect(await screen.findByText("Obligatorio para tu rol")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Recibir: Recordatorio de seguimiento" })).toBeDisabled();
    await user.click(screen.getByRole("checkbox", { name: "Email: Recordatorio de seguimiento" }));
    await user.click(screen.getByRole("checkbox", { name: "Recibir: Mensaje recibido" }));
    expect(screen.getByRole("checkbox", { name: "Email: Mensaje recibido" })).toBeDisabled();
    await user.click(await screen.findByRole("button", { name: "Guardar cambios" }));

    expect(notificaciones_service.guardarPreferencias).toHaveBeenCalledWith([
      { tipo: "RECORDATORIO_SEGUIMIENTO", habilitada: true, recibirEmail: true },
      { tipo: "MENSAJE_RECIBIDO", habilitada: false, recibirEmail: false },
    ]);
    expect(await screen.findByRole("status")).toHaveTextContent("Preferencias guardadas");
  });

  it("names the pending-evaluation notice and says when it arrives", async () => {
    vi.mocked(notificaciones_service.verPreferencias).mockResolvedValue(okResult([{ tipo: "EVALUACION_PENDIENTE", habilitada: true, recibirEmail: false, obligatoria: false }]));
    renderWithClient(<PreferenciasView />);

    expect(await screen.findByRole("checkbox", { name: "Recibir: Evaluación pendiente" })).toBeChecked();
    expect(screen.getByText("Cuando tenés un test para rendir o para corregir")).toBeInTheDocument();
  });

  it("restores the defaults", async () => {
    const user = userEvent.setup();
    vi.mocked(notificaciones_service.verPreferencias).mockResolvedValue(okResult(PREFERENCIAS.map((preferencia) => ({ ...preferencia, recibirEmail: true }))));
    vi.mocked(notificaciones_service.restablecerPreferencias).mockResolvedValue(okResult(PREFERENCIAS));
    renderWithClient(<PreferenciasView />);

    expect(await screen.findByRole("checkbox", { name: "Email: Mensaje recibido" })).toBeChecked();
    await user.click(await screen.findByRole("button", { name: "Restablecer valores por defecto" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Restableciste los valores por defecto");
    expect(screen.getByRole("checkbox", { name: "Email: Mensaje recibido" })).not.toBeChecked();
  });
});
