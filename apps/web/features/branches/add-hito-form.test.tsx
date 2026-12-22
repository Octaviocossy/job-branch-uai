import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EResult } from "@/models";
import { errorResult, okResult } from "@/test/api-error-fixture";
import { application, RECLUTADORA } from "@/test/application-fixture";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { ALL_POSTULANTE_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { clearAuthToken, setAuthToken } from "@/utilities/auth-token.utility";
import { diaLocal } from "@/utilities/date.utility";

vi.mock("@/services/applications.service", () => ({ applications_service: { addHito: vi.fn() } }));
vi.mock("@/services/auth.service", () => ({ auth_service: { me: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn() } }));

import { applications_service } from "@/services/applications.service";
import { auth_service } from "@/services/auth.service";
import { AddHitoForm } from "./add-hito-form";
import { AVISO_TEXTO_PRIVADO } from "./aviso-texto-privado";

const EXTERNA = application();
const PUBLICADA = application({ responsable: RECLUTADORA, puedeGestionar: true });

describe("AddHitoForm", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(auth_service.me).mockResolvedValue({ type: EResult.SUCCESS, value: sessionWith(ALL_POSTULANTE_CODES), status: 200 });
    vi.mocked(applications_service.addHito).mockResolvedValue(okResult(EXTERNA));
    setAuthToken("test-token");
  });

  afterEach(() => {
    clearAuthToken();
  });

  async function abrir(app = EXTERNA) {
    const user = userEvent.setup();
    renderWithClient(<AddHitoForm app={app} />);
    await user.click(await screen.findByRole("button", { name: /Agregar hito/ }));

    return user;
  }

  it("records a Hito of today, with no text when the box is left empty", async () => {
    const user = await abrir();

    await user.click(screen.getByRole("button", { name: "Registrar hito" }));

    await waitFor(() => expect(applications_service.addHito).toHaveBeenCalledWith(EXTERNA.id, { tipo: "RRHH", date: diaLocal(new Date()) }));
  });

  it("asks for observations on a rejection", async () => {
    const user = await abrir();

    await user.selectOptions(screen.getByLabelText("Tipo de evento"), "Candidato Rechazado");
    await user.click(screen.getByRole("button", { name: "Registrar hito" }));

    expect(await screen.findByText("Un rechazo necesita observaciones")).toBeInTheDocument();
    expect(applications_service.addHito).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Observaciones (obligatorias)"), "Falta experiencia en Java");
    await user.click(screen.getByRole("button", { name: "Registrar hito" }));

    await waitFor(() =>
      expect(applications_service.addHito).toHaveBeenCalledWith(EXTERNA.id, {
        tipo: "Candidato Rechazado",
        date: diaLocal(new Date()),
        observaciones: "Falta experiencia en Java",
      }),
    );
  });

  it("says who reads the text only on a published branch", async () => {
    await abrir(PUBLICADA);

    expect(screen.getByText(AVISO_TEXTO_PRIVADO)).toBeInTheDocument();
  });

  it("does not warn about who reads the text on an external branch", async () => {
    await abrir();

    expect(screen.queryByText(AVISO_TEXTO_PRIVADO)).not.toBeInTheDocument();
  });

  it("shows why the API refused the Hito and stays open", async () => {
    vi.mocked(applications_service.addHito).mockResolvedValue(errorResult(409, { codigo: "POSTULACION_FINALIZADA", message: "El proceso ya terminó: no admite nuevos hitos." }));
    const user = await abrir();

    await user.click(screen.getByRole("button", { name: "Registrar hito" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("El proceso ya terminó: no admite nuevos hitos.");
    expect(screen.getByRole("button", { name: "Registrar hito" })).toBeInTheDocument();
  });

  it.each([
    ["an archived branch", { archived: true }],
    ["a finished process", { status: "Rechazado" as const }],
    ["a branch the caller does not work on", { puedeGestionar: false }],
  ])("is not offered on %s", async (_caso, cambios) => {
    renderWithClient(
      <>
        <AddHitoForm app={EXTERNA} />
        <AddHitoForm app={application(cambios)} />
      </>,
    );

    // The open branch's toggle proves the permissions are loaded.
    expect(await screen.findAllByRole("button", { name: /Agregar hito/ })).toHaveLength(1);
  });
});
