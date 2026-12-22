import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type BranchSummary, EResult, type RecruiterResponsable } from "@/models";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { ADMINISTRADOR_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { clearAuthToken, setAuthToken } from "@/utilities/auth-token.utility";

vi.mock("@/services/admin-branches.service", () => ({ admin_branches_service: { list: vi.fn(), reassign: vi.fn(), reactivate: vi.fn() } }));
vi.mock("@/services/recruiters.service", () => ({ recruiters_service: { list: vi.fn() } }));
vi.mock("@/services/auth.service", () => ({
  auth_service: { me: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn() },
}));

import { RamasAdminView } from "@/features/admin/ramas-admin-view";
import { admin_branches_service } from "@/services/admin-branches.service";
import { auth_service } from "@/services/auth.service";
import { recruiters_service } from "@/services/recruiters.service";

const ANA: RecruiterResponsable = { usuarioId: "11111111-1111-4111-8111-111111111111", nombre: "Ana Ruiz", email: "ana@acme.test" };
const BRUNO: RecruiterResponsable = { usuarioId: "22222222-2222-4222-8222-222222222222", nombre: "Bruno Sosa", email: "bruno@acme.test" };

function rama(cambios: Partial<BranchSummary>): BranchSummary {
  return {
    id: "b1",
    company: "Acme",
    role: "Backend Engineer",
    status: "RRHH",
    appliedDate: "2026-12-01",
    lastUpdated: "2026-12-10",
    postulante: { usuarioId: "33333333-3333-4333-8333-333333333333", nombre: "Juana Paz", email: "juana@mail.test" },
    responsable: ANA,
    archived: false,
    ...cambios,
  };
}

const PUBLICADA = rama({});
const EXTERNA = rama({ id: "b2", company: "Globant", role: "SRE", responsable: null });
const ARCHIVADA = rama({ id: "b3", company: "Ualá", role: "Data Engineer", archived: true });

describe("RamasAdminView", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.mocked(auth_service.me)
      .mockReset()
      .mockResolvedValue({ type: EResult.SUCCESS, value: sessionWith(ADMINISTRADOR_CODES), status: 200 });
    vi.mocked(admin_branches_service.list)
      .mockReset()
      .mockResolvedValue({ type: EResult.SUCCESS, value: { items: [PUBLICADA, EXTERNA, ARCHIVADA] }, status: 200 });
    vi.mocked(admin_branches_service.reassign).mockReset().mockResolvedValue({ type: EResult.SUCCESS, value: PUBLICADA, status: 201 });
    vi.mocked(admin_branches_service.reactivate).mockReset().mockResolvedValue({ type: EResult.SUCCESS, value: ARCHIVADA, status: 201 });
    vi.mocked(recruiters_service.list)
      .mockReset()
      .mockResolvedValue({ type: EResult.SUCCESS, value: { items: [ANA, BRUNO] }, status: 200 });
    setAuthToken("test-token");
  });

  afterEach(() => {
    clearAuthToken();
  });

  it("shows the active branches first, and the archived ones or all of them on demand", async () => {
    const user = userEvent.setup();
    renderWithClient(<RamasAdminView />);

    expect(await screen.findByText("Backend Engineer")).toBeInTheDocument();
    expect(screen.getByText("A cargo de Ana Ruiz")).toBeInTheDocument();
    expect(screen.getByText("Postulación externa")).toBeInTheDocument();
    expect(screen.queryByText("Data Engineer")).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Archivadas" }));
    expect(screen.getByText("Data Engineer")).toBeInTheDocument();
    expect(screen.getByText("Archivada")).toBeInTheDocument();
    expect(screen.queryByText("Backend Engineer")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Todas" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("offers no reassignment on an external branch", async () => {
    renderWithClient(<RamasAdminView />);

    expect(await screen.findByRole("button", { name: "Reasignar Backend Engineer en Acme, de Juana Paz" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Reasignar SRE/ })).not.toBeInTheDocument();
  });

  it("reassigns to the chosen Recruiter, offering everyone but the current one", async () => {
    const user = userEvent.setup();
    renderWithClient(<RamasAdminView />);

    await user.click(await screen.findByRole("button", { name: /Reasignar Backend Engineer/ }));
    const dialog = screen.getByRole("dialog", { name: "Reasignar responsable" });
    await within(dialog).findByRole("option", { name: /Bruno Sosa/ });
    expect(within(dialog).queryByRole("option", { name: /Ana Ruiz/ })).not.toBeInTheDocument();

    await user.selectOptions(within(dialog).getByRole("combobox", { name: "Nuevo responsable" }), BRUNO.usuarioId);
    await user.click(within(dialog).getByRole("button", { name: "Reasignar" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(admin_branches_service.reassign).toHaveBeenCalledWith("b1", { recruiterId: BRUNO.usuarioId });
  });

  it("reactivates only after confirming", async () => {
    const user = userEvent.setup();
    renderWithClient(<RamasAdminView />);

    await user.click(await screen.findByRole("button", { name: "Archivadas" }));
    await user.click(await screen.findByRole("button", { name: /Reactivar Data Engineer/ }));
    expect(admin_branches_service.reactivate).not.toHaveBeenCalled();

    const dialog = screen.getByRole("dialog", { name: "Reactivar postulación" });
    expect(within(dialog).getByText("Vuelve a los tableros con su historial intacto.")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Reactivar" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(admin_branches_service.reactivate).toHaveBeenCalledWith("b3");
  });
});
