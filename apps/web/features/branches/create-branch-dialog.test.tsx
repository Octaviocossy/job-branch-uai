import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Application } from "@/models";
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

  async function fillAndSubmit(cargarContacto?: (user: ReturnType<typeof userEvent.setup>) => Promise<void>, ramas: Application[] = []) {
    const user = userEvent.setup();
    renderWithClient(<CreateBranchDialog open onOpenChange={onOpenChange} applications={ramas} />);
    await screen.findByLabelText("Versión de CV", { selector: "select" });

    await user.type(screen.getByLabelText("Empresa"), "Ualá");
    await user.type(screen.getByLabelText("Rol"), "Frontend Lead");
    await user.type(screen.getByLabelText("Fecha de postulación"), "2026-10-01");
    await cargarContacto?.(user);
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
    expect(vi.mocked(applications_service.create).mock.calls[0]?.[0]).not.toHaveProperty("recruiter");
    expect(screen.queryByLabelText("Usar un contacto ya cargado")).not.toBeInTheDocument();
  }, 15000);

  it("sends the Recruiter contact with only the fields that were typed", async () => {
    vi.mocked(applications_service.create).mockResolvedValue(okResult(application()));

    await fillAndSubmit(async (user) => {
      await user.type(screen.getByLabelText("Nombre del reclutador"), "Laura García");
      await user.type(screen.getByLabelText("LinkedIn"), "https://www.linkedin.com/in/laura");
    });

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(vi.mocked(applications_service.create).mock.calls[0]?.[0].recruiter).toStrictEqual({ name: "Laura García", linkedin: "www.linkedin.com/in/laura" });
  }, 15000);

  it("asks for the name of a contact that only has an email", async () => {
    await fillAndSubmit((user) => user.type(screen.getByLabelText("Email"), "laura@meli.com"));

    expect(await screen.findByText("Ingresá el nombre del reclutador")).toBeInTheDocument();
    expect(applications_service.create).not.toHaveBeenCalled();
  }, 15000);

  it("reuses a contact of another branch, listed once per email", async () => {
    const laura = { name: "Laura García", email: "laura@meli.com", linkedin: "linkedin.com/in/laura" };
    vi.mocked(applications_service.create).mockResolvedValue(okResult(application()));
    const ramas = [application({ recruiter: { name: "Laura", email: "LAURA@meli.com" } }), application({ appliedDate: "2024-05-01", recruiter: laura }), application()];

    await fillAndSubmit(async (user) => {
      const guardados = await screen.findByLabelText("Usar un contacto ya cargado");
      expect(within(guardados).getAllByRole("option")).toHaveLength(2);
      await user.selectOptions(guardados, "Laura García — laura@meli.com");
      expect(screen.getByLabelText("Email")).toHaveValue("laura@meli.com");
    }, ramas);

    await waitFor(() => expect(applications_service.create).toHaveBeenCalled());
    expect(vi.mocked(applications_service.create).mock.calls[0]?.[0].recruiter).toStrictEqual(laura);
  }, 15000);

  it("lists neither drafts nor archived versions", async () => {
    renderWithClient(<CreateBranchDialog open onOpenChange={onOpenChange} applications={[]} />);
    await screen.findByLabelText("Versión de CV", { selector: "select" });

    expect(versiones().map((option) => option.textContent)).toEqual(["v1.0 — Backend", "v2.0 — Frontend"]);
    await waitFor(() => expect(screen.getByLabelText("Versión de CV")).toHaveValue(PRINCIPAL.id));
  });

  it("sends the Postulante to Perfiles CV when no version is usable", async () => {
    vi.mocked(cv_versions_service.list).mockResolvedValue(okResult([BORRADOR, ARCHIVADO]));

    renderWithClient(<CreateBranchDialog open onOpenChange={onOpenChange} applications={[]} />);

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
