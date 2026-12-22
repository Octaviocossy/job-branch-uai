import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { errorResult, okResult } from "@/test/api-error-fixture";
import { application } from "@/test/application-fixture";
import { cvVersion } from "@/test/cv-version-fixture";
import { renderWithClient } from "@/test/test-utils";

vi.mock("@/services/applications.service", () => ({ applications_service: { create: vi.fn() } }));
vi.mock("@/services/cv-versions.service", () => ({ cv_versions_service: { list: vi.fn() } }));

import { applications_service } from "@/services/applications.service";
import { cv_versions_service } from "@/services/cv-versions.service";
import { CreateBranchDialog } from "./create-branch-dialog";

const BORRADOR = cvVersion({ id: "a0000000-0000-4000-8000-000000000000", name: "v3.0", estado: "borrador" });
const DISPONIBLE = cvVersion({ id: "a1111111-1111-4111-8111-111111111111", name: "v1.0" });
const PRINCIPAL = cvVersion({ id: "a2222222-2222-4222-8222-222222222222", name: "v2.0", focus: "Frontend", esPerfilSalida: true, estado: "seleccionado_salida" });
const ARCHIVADO = cvVersion({ id: "a3333333-3333-4333-8333-333333333333", name: "v0.1", estado: "archivado" });

const versiones = () => within(screen.getByLabelText("Versión de CV")).getAllByRole("option");

describe("CreateBranchDialog", () => {
  const onOpenChange = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(cv_versions_service.list).mockResolvedValue(okResult([BORRADOR, DISPONIBLE, PRINCIPAL, ARCHIVADO]));
  });

  async function fillAndSubmit() {
    const user = userEvent.setup();
    renderWithClient(<CreateBranchDialog open onOpenChange={onOpenChange} />);
    await screen.findByLabelText("Versión de CV", { selector: "select" });

    await user.type(screen.getByLabelText("Empresa"), "Ualá");
    await user.type(screen.getByLabelText("Rol"), "Frontend Lead");
    await user.type(screen.getByLabelText("Fecha de postulación"), "2026-10-01");
    await user.click(screen.getByRole("button", { name: "Crear rama" }));
  }

  it("offers only the usable versions, preselects the Output Profile and sends its id", async () => {
    vi.mocked(applications_service.create).mockResolvedValue(okResult(application()));

    await fillAndSubmit();

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(applications_service.create).toHaveBeenCalledWith({
      company: "Ualá",
      role: "Frontend Lead",
      status: "Enviado",
      appliedDate: "2026-10-01",
      cvVersionId: PRINCIPAL.id,
      techStack: [],
    });
  }, 15000);

  it("lists neither drafts nor archived versions", async () => {
    renderWithClient(<CreateBranchDialog open onOpenChange={onOpenChange} />);
    await screen.findByLabelText("Versión de CV", { selector: "select" });

    expect(versiones().map((option) => option.textContent)).toEqual(["v1.0 — Backend", "v2.0 — Frontend"]);
    await waitFor(() => expect(screen.getByLabelText("Versión de CV")).toHaveValue(PRINCIPAL.id));
  });

  it("sends the Postulante to Perfiles CV when no version is usable", async () => {
    vi.mocked(cv_versions_service.list).mockResolvedValue(okResult([BORRADOR, ARCHIVADO]));

    renderWithClient(<CreateBranchDialog open onOpenChange={onOpenChange} />);

    const link = await screen.findByRole("link", { name: "Perfiles CV" });
    expect(link).toHaveAttribute("href", "/profiles");
    expect(link.closest("p")).toHaveTextContent("Subí un CV en Perfiles CV para poder postularte");
    expect(screen.getByRole("button", { name: "Crear rama" })).toBeDisabled();
  });

  it("shows why the API refused and stays open", async () => {
    vi.mocked(applications_service.create).mockResolvedValue(errorResult(400, { codigo: "CV_NO_DISPONIBLE", message: "Esa versión de CV no se puede usar" }));

    await fillAndSubmit();

    expect(await screen.findByRole("alert")).toHaveTextContent("Esa versión de CV no se puede usar");
    expect(onOpenChange).not.toHaveBeenCalled();
  }, 15000);
});
