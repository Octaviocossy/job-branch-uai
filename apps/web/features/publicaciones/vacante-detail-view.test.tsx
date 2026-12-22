import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Application, CvVersion } from "@/models";
import { errorResult, okResult } from "@/test/api-error-fixture";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { ALL_POSTULANTE_CODES, RECRUITER_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { vacanteDetalle } from "@/test/vacante-fixture";
import { setAuthToken } from "@/utilities/auth-token.utility";

vi.mock("@/services/auth.service", () => ({ auth_service: { me: vi.fn() } }));
vi.mock("@/services/cv-versions.service", () => ({ cv_versions_service: { list: vi.fn() } }));
vi.mock("@/services/vacantes.service", () => ({ vacantes_service: { view: vi.fn(), postularse: vi.fn() } }));

import { auth_service } from "@/services/auth.service";
import { cv_versions_service } from "@/services/cv-versions.service";
import { vacantes_service } from "@/services/vacantes.service";
import { VacanteDetailView } from "./vacante-detail-view";

const RAMA_ID = "99999999-9999-4999-8999-999999999999";
const VACANTE = vacanteDetalle();

function cv(overrides: Partial<CvVersion>): CvVersion {
  return {
    id: "a1111111-1111-4111-8111-111111111111",
    name: "v1.0",
    focus: "Backend",
    tags: [],
    esPerfilSalida: false,
    estado: "disponible",
    tamanioBytes: 100,
    createdAt: "2026-01-01",
    rendimiento: { applications: 0, interviews: 0 },
    snapshotVacanteId: null,
    archivoNombre: null,
    cartaPresentacion: null,
    ...overrides,
  };
}

const PRINCIPAL = cv({ id: "a2222222-2222-4222-8222-222222222222", name: "v2.0", esPerfilSalida: true, estado: "seleccionado_salida" });
const ARCHIVADO = cv({ id: "a3333333-3333-4333-8333-333333333333", name: "v0.1", estado: "archivado" });

describe("VacanteDetailView", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.resetAllMocks();
    setAuthToken("test-token");
    vi.mocked(auth_service.me).mockResolvedValue(okResult(sessionWith(ALL_POSTULANTE_CODES)));
    vi.mocked(cv_versions_service.list).mockResolvedValue(okResult([cv({}), PRINCIPAL, ARCHIVADO]));
    vi.mocked(vacantes_service.view).mockResolvedValue(okResult(VACANTE));
  });

  it("applies with the Output Profile by default, never offering an archived version, and links to the application", async () => {
    const user = userEvent.setup();
    vi.mocked(vacantes_service.view)
      .mockResolvedValueOnce(okResult(VACANTE))
      .mockResolvedValue(okResult(vacanteDetalle({ ramaPropiaId: RAMA_ID })));
    vi.mocked(vacantes_service.postularse).mockResolvedValue(okResult({ id: RAMA_ID } as Application));
    renderWithClient(<VacanteDetailView id={VACANTE.id} />);

    await user.click(await screen.findByRole("button", { name: "Postularme" }));
    expect(await screen.findByLabelText("Versión de CV")).toHaveValue(PRINCIPAL.id);
    expect(screen.queryByRole("option", { name: /v0\.1/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Enviar postulación" }));

    expect(vacantes_service.postularse).toHaveBeenCalledWith(VACANTE.id, { cvVersionId: PRINCIPAL.id });
    expect(await screen.findByRole("link", { name: "Ver mi postulación" })).toHaveAttribute("href", `/branches/${RAMA_ID}`);
    expect(screen.getByRole("status")).toHaveTextContent("Te postulaste a esta vacante");
  });

  it("sends the Postulante to Perfiles CV when no version can back an application", async () => {
    const user = userEvent.setup();
    vi.mocked(cv_versions_service.list).mockResolvedValue(okResult([cv({ estado: "borrador" }), ARCHIVADO]));
    renderWithClient(<VacanteDetailView id={VACANTE.id} />);

    await user.click(await screen.findByRole("button", { name: "Postularme" }));

    const link = await screen.findByRole("link", { name: "Perfiles CV" });
    expect(link).toHaveAttribute("href", "/profiles");
    expect(link.closest("p")).toHaveTextContent("Subí un CV en Perfiles CV para poder postularte");
    expect(screen.getByRole("button", { name: "Enviar postulación" })).toBeDisabled();
  });

  it("shows why an application was refused", async () => {
    const user = userEvent.setup();
    vi.mocked(vacantes_service.postularse).mockResolvedValue(errorResult(409, { codigo: "VACANTE_NO_ADMITE_POSTULACIONES", message: "La vacante ya no admite postulaciones" }));
    renderWithClient(<VacanteDetailView id={VACANTE.id} />);

    await user.click(await screen.findByRole("button", { name: "Postularme" }));
    await screen.findByLabelText("Versión de CV");
    await user.click(screen.getByRole("button", { name: "Enviar postulación" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("La vacante ya no admite postulaciones");
  });

  it("says when it no longer admits applications", async () => {
    vi.mocked(vacantes_service.view).mockResolvedValue(okResult(vacanteDetalle({ estado: "Pausada", admiteRamas: false })));
    renderWithClient(<VacanteDetailView id={VACANTE.id} />);

    expect(await screen.findByText("Esta vacante no admite nuevas postulaciones.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Postularme" })).not.toBeInTheDocument();
  });

  it("does not offer to apply to a Recruiter", async () => {
    vi.mocked(auth_service.me).mockResolvedValue(okResult(sessionWith(RECRUITER_CODES)));
    renderWithClient(<VacanteDetailView id={VACANTE.id} />);

    await screen.findByRole("heading", { name: VACANTE.titulo });
    await vi.waitFor(() => expect(auth_service.me).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: "Postularme" })).not.toBeInTheDocument();
  });
});
