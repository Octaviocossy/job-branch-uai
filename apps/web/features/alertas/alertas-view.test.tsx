import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SuscripcionItem } from "@/models";
import { errorResult, okResult } from "@/test/api-error-fixture";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { ALL_POSTULANTE_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { setAuthToken } from "@/utilities/auth-token.utility";

vi.mock("@/services/auth.service", () => ({ auth_service: { me: vi.fn() } }));
vi.mock("@/services/suscripciones.service", () => ({
  suscripciones_service: { list: vi.fn(), coincidencias: vi.fn(), create: vi.fn(), update: vi.fn(), pausar: vi.fn(), activar: vi.fn(), delete: vi.fn() },
}));

import { auth_service } from "@/services/auth.service";
import { suscripciones_service } from "@/services/suscripciones.service";
import { AlertasView } from "./alertas-view";

const REACT: SuscripcionItem = {
  id: "b1111111-1111-4111-8111-111111111111",
  usuarioId: "5f1c1f0e-8f3a-4d1e-9c55-3d2a9a7e2b10",
  tecnologias: ["React", "TypeScript"],
  modalidad: "Remoto",
  seniority: null,
  estado: "Activa",
  fechaCreacion: "2026-09-12T12:00:00.000Z",
  vacantesNotificadas: 4,
};
const AWS: SuscripcionItem = { ...REACT, id: "b2222222-2222-4222-8222-222222222222", tecnologias: ["AWS"], estado: "Pausada" };

const listado = (activas = 1) => okResult({ items: [REACT, AWS], activas, maximo: 5 });

describe("AlertasView", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.resetAllMocks();
    setAuthToken("test-token");
    vi.mocked(auth_service.me).mockResolvedValue(okResult(sessionWith(ALL_POSTULANTE_CODES)));
    vi.mocked(suscripciones_service.list).mockResolvedValue(listado());
    vi.mocked(suscripciones_service.coincidencias).mockResolvedValue(okResult({ cantidad: 6 }));
  });

  it("creates an alert and confirms it with how many published vacancies match", async () => {
    const user = userEvent.setup();
    vi.mocked(suscripciones_service.create).mockResolvedValue(okResult(REACT));
    renderWithClient(<AlertasView />);

    await user.type(await screen.findByLabelText(/Tecnologías \*/), "go{Enter}");
    expect(await screen.findByText("6 vacantes publicadas")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Seniority"), "Junior");
    await user.click(screen.getByRole("button", { name: "Crear alerta" }));

    expect(suscripciones_service.create).toHaveBeenCalledWith({ tecnologias: ["Go"], modalidad: null, seniority: "Junior" });
    expect(await screen.findByText(/Alerta creada\. Hoy hay 6 vacantes publicadas que coinciden/)).toHaveAttribute("role", "status");
  });

  it("asks for at least one technology", async () => {
    const user = userEvent.setup();
    renderWithClient(<AlertasView />);

    await user.click(await screen.findByRole("button", { name: "Crear alerta" }));

    expect(await screen.findByText("Elegí al menos una tecnología")).toBeInTheDocument();
    expect(suscripciones_service.create).not.toHaveBeenCalled();
  });

  it("blocks creation at the limit, but still lets one be edited", async () => {
    const user = userEvent.setup();
    vi.mocked(suscripciones_service.list).mockResolvedValue(listado(5));
    renderWithClient(<AlertasView />);

    expect(await screen.findByText(/Llegaste al máximo de 5 alertas activas/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Crear alerta" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Editar alerta React, TypeScript" }));
    expect(screen.getByLabelText("Modalidad")).toHaveValue("Remoto");
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeEnabled();
  });

  it("offers to edit the existing alert when the new one repeats it", async () => {
    const user = userEvent.setup();
    vi.mocked(suscripciones_service.create).mockResolvedValue(
      errorResult(409, { codigo: "SUSCRIPCION_DUPLICADA", message: "Ya tenés una alerta con los mismos criterios", suscripcionId: REACT.id }),
    );
    renderWithClient(<AlertasView />);

    await user.type(await screen.findByLabelText(/Tecnologías \*/), "react{Enter}");
    await user.click(screen.getByRole("button", { name: "Crear alerta" }));
    await user.click(await screen.findByRole("button", { name: "Editar la alerta existente" }));

    expect(screen.getByRole("heading", { name: "Editar alerta" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Quitar TypeScript" })).toBeInTheDocument();
  });

  it("pauses an active alert, and says why a paused one could not be activated", async () => {
    const user = userEvent.setup();
    vi.mocked(suscripciones_service.pausar).mockResolvedValue(okResult(REACT));
    vi.mocked(suscripciones_service.activar).mockResolvedValue(errorResult(409, { codigo: "LIMITE_ALCANZADO", message: "Alcanzaste el máximo de 5 alertas activas" }));
    renderWithClient(<AlertasView />);

    await user.click(await screen.findByRole("checkbox", { name: "Alerta activa: React, TypeScript" }));
    expect(suscripciones_service.pausar).toHaveBeenCalledWith(REACT.id);

    await user.click(screen.getByRole("checkbox", { name: "Alerta activa: AWS" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Alcanzaste el máximo de 5 alertas activas");
  });

  it("deletes an alert only after confirming", async () => {
    const user = userEvent.setup();
    vi.mocked(suscripciones_service.delete).mockResolvedValue(okResult(undefined));
    renderWithClient(<AlertasView />);

    await user.click(await screen.findByRole("button", { name: "Eliminar alerta AWS" }));
    expect(suscripciones_service.delete).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Eliminar alerta" }));

    expect(suscripciones_service.delete).toHaveBeenCalledWith(AWS.id);
    expect(await screen.findByRole("status")).toHaveTextContent("Alerta eliminada");
  });
});
