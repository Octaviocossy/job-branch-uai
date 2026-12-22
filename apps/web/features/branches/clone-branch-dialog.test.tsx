import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { errorResult, okResult } from "@/test/api-error-fixture";
import { application, RECLUTADORA } from "@/test/application-fixture";
import { renderWithClient } from "@/test/test-utils";
import { publicacion } from "@/test/vacante-fixture";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/services/applications.service", () => ({ applications_service: { clone: vi.fn() } }));
vi.mock("@/services/vacantes.service", () => ({ vacantes_service: { listMias: vi.fn() } }));

import { applications_service } from "@/services/applications.service";
import { vacantes_service } from "@/services/vacantes.service";
import { CloneBranchDialog } from "./clone-branch-dialog";

const EXTERNA = application();
const PUBLICADA = application({ responsable: RECLUTADORA });

const ACTUAL = publicacion({ id: PUBLICADA.vacanteId });
const OTRA = publicacion({ id: "22222222-2222-4222-8222-222222222222", titulo: "Data Engineer" });
const PAUSADA = publicacion({ id: "33333333-3333-4333-8333-333333333333", titulo: "QA Automation", estado: "Pausada" });

const CLON = application({ id: "b2222222-2222-4222-8222-222222222222" });

describe("CloneBranchDialog", () => {
  const onClose = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(vacantes_service.listMias).mockResolvedValue(okResult({ items: [ACTUAL, OTRA, PAUSADA] }));
  });

  it("offers a published branch the Recruiter's other published vacancies and goes to the new branch", async () => {
    vi.mocked(applications_service.clone).mockResolvedValue(okResult(CLON));
    const user = userEvent.setup();
    renderWithClient(<CloneBranchDialog app={PUBLICADA} onClose={onClose} />);

    const select = await screen.findByLabelText("Vacante de destino");
    expect(
      within(select)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Elegí una vacante", "Data Engineer — Globant"]);
    expect(screen.getByRole("button", { name: "Crear copia" })).toBeDisabled();

    await user.selectOptions(select, OTRA.id);
    await user.click(screen.getByRole("button", { name: "Crear copia" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith(`/branches/${CLON.id}`));
    expect(applications_service.clone).toHaveBeenCalledWith(PUBLICADA.id, { destino: "publicada", vacanteId: OTRA.id });
    expect(onClose).toHaveBeenCalled();
  });

  it("shows why the API refused the copy", async () => {
    vi.mocked(applications_service.clone).mockResolvedValue(errorResult(409, { codigo: "YA_POSTULADO", message: "Ya hay una postulación activa de esa persona a esta vacante." }));
    const user = userEvent.setup();
    renderWithClient(<CloneBranchDialog app={PUBLICADA} onClose={onClose} />);

    await user.selectOptions(await screen.findByLabelText("Vacante de destino"), OTRA.id);
    await user.click(screen.getByRole("button", { name: "Crear copia" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Ya hay una postulación activa de esa persona a esta vacante.");
    expect(push).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("asks an external branch for the company and the role", async () => {
    vi.mocked(applications_service.clone).mockResolvedValue(okResult(CLON));
    const user = userEvent.setup();
    renderWithClient(<CloneBranchDialog app={EXTERNA} onClose={onClose} />);

    await user.click(screen.getByRole("button", { name: "Crear copia" }));
    expect(await screen.findByText("Ingresá la empresa")).toBeInTheDocument();
    expect(screen.getByText("Ingresá el puesto")).toBeInTheDocument();
    expect(applications_service.clone).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Empresa"), "  Ualá ");
    await user.type(screen.getByLabelText("Rol"), "Frontend Lead");
    await user.click(screen.getByRole("button", { name: "Crear copia" }));

    await waitFor(() => expect(applications_service.clone).toHaveBeenCalledWith(EXTERNA.id, { destino: "externa", company: "Ualá", role: "Frontend Lead" }));
    expect(vacantes_service.listMias).not.toHaveBeenCalled();
  });
});
