import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EResult, type FollowupItem } from "@/models";
import { application, RECLUTADORA } from "@/test/application-fixture";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { ALL_POSTULANTE_CODES, RECRUITER_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { clearAuthToken, setAuthToken } from "@/utilities/auth-token.utility";

vi.mock("@/services/applications.service", () => ({
  applications_service: { list: vi.fn(), getById: vi.fn(), create: vi.fn(), clone: vi.fn(), archive: vi.fn(), addHito: vi.fn() },
}));

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

vi.mock("@/services/cv-versions.service", () => ({
  cv_versions_service: { list: vi.fn(), create: vi.fn(), uploadFile: vi.fn(), setOutputProfile: vi.fn(), archive: vi.fn() },
}));

vi.mock("@/services/followup.service", () => ({
  followup_service: { list: vi.fn(), markDone: vi.fn() },
}));

vi.mock("@/services/auth.service", () => ({
  auth_service: { me: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn() },
}));

import { BranchesView } from "@/features/branches/branches-view";
import { applications_service } from "@/services/applications.service";
import { auth_service } from "@/services/auth.service";
import { cv_versions_service } from "@/services/cv-versions.service";
import { followup_service } from "@/services/followup.service";

const MELI = application({ id: "app-1" });
const GLOBANT = application({
  id: "app-2",
  company: "Globant",
  role: "React Developer",
  status: "Oferta",
  cvVersion: "v1.0 — General",
  appliedDate: "2024-01-05",
  lastUpdated: "2024-01-10",
  techStack: ["Vue"],
});
const ARCHIVED = application({
  id: "app-3",
  company: "OldCo",
  role: "Backend Developer",
  status: "RRHH",
  cvVersion: "v1.0 — General",
  appliedDate: "2023-12-01",
  lastUpdated: "2023-12-15",
  techStack: ["Go"],
  archived: true,
});

function followupLists(items: FollowupItem[]) {
  vi.mocked(followup_service.list).mockResolvedValue({
    type: EResult.SUCCESS,
    value: { items, summary: { critical: 0, warn: 0, ok: 0 }, thresholds: { warn: 7, critical: 15 } },
    status: 200,
  });
}

function followupItem(ramaId: string, urgency: FollowupItem["urgency"]): FollowupItem {
  return { ramaId, company: "Mercado Libre", role: "Senior Frontend Engineer", status: "RRHH", lastUpdated: "2024-01-02", daysSince: 9, urgency, contacto: null };
}

describe("BranchesView", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.mocked(applications_service.list).mockReset();
    vi.mocked(applications_service.clone).mockReset();
    vi.mocked(applications_service.archive).mockReset();
    vi.mocked(cv_versions_service.list).mockReset();
    vi.mocked(followup_service.list).mockReset();
    followupLists([]);
    vi.mocked(auth_service.me).mockReset();
    vi.mocked(auth_service.me).mockResolvedValue({ type: EResult.SUCCESS, value: sessionWith(ALL_POSTULANTE_CODES), status: 200 });
    setAuthToken("test-token");
  });

  afterEach(() => {
    clearAuthToken();
  });

  it("filters by search text and hides archived branches until toggled", async () => {
    vi.mocked(applications_service.list).mockResolvedValue({
      type: EResult.SUCCESS,
      value: [MELI, GLOBANT, ARCHIVED],
      status: 200,
    });

    const user = userEvent.setup();
    renderWithClient(<BranchesView />);

    expect(await screen.findByText("Mercado Libre")).toBeInTheDocument();
    expect(screen.getByText("Globant")).toBeInTheDocument();
    expect(screen.queryByText("OldCo")).not.toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText("Buscar empresa, rol, tecnología…");
    await user.click(searchInput);
    await user.paste("Mercado");

    expect(screen.getByText("Mercado Libre")).toBeInTheDocument();
    expect(screen.queryByText("Globant")).not.toBeInTheDocument();

    await user.clear(searchInput);
    await user.click(screen.getByRole("button", { name: /Archivadas/i }));

    expect(await screen.findByText("OldCo")).toBeInTheDocument();
  }, 15000);

  it("marks an archived branch beside its status, without ghosting or a second archiving", async () => {
    vi.mocked(applications_service.list).mockResolvedValue({ type: EResult.SUCCESS, value: [ARCHIVED], status: 200 });

    const user = userEvent.setup();
    renderWithClient(<BranchesView />);

    await user.click(await screen.findByRole("button", { name: /Archivadas/i }));

    // The clone icon proves the permissions are loaded.
    expect(await screen.findByRole("button", { name: "Clonar rama de OldCo" })).toBeInTheDocument();
    const card = within(screen.getByRole("link", { name: /OldCo/ }));
    expect(card.getByText("Archivada")).toBeInTheDocument();
    expect(card.getByText("RRHH")).toBeInTheDocument();
    expect(card.queryByText(/sin resp\./)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Archivar rama de OldCo" })).not.toBeInTheDocument();
  }, 15000);

  it("says how long a branch has waited only when the follow-up lists it past the warning period", async () => {
    const reciente = application({ id: "app-6", company: "Ualá" });
    const sinListar = application({ id: "app-7", company: "Deel", responsable: RECLUTADORA, puedeGestionar: false });
    vi.mocked(applications_service.list).mockResolvedValue({ type: EResult.SUCCESS, value: [MELI, reciente, sinListar], status: 200 });
    followupLists([followupItem("app-1", "warn"), followupItem("app-6", "ok")]);

    renderWithClient(<BranchesView />);

    // All three are as old: only what the API says about each tells them apart.
    expect(await within(await screen.findByRole("link", { name: /Mercado Libre/ })).findByText(/sin resp\./)).toBeInTheDocument();
    expect(within(screen.getByRole("link", { name: /Ualá/ })).queryByText(/sin resp\./)).not.toBeInTheDocument();
    expect(within(screen.getByRole("link", { name: /Deel/ })).queryByText(/sin resp\./)).not.toBeInTheDocument();
  }, 15000);

  it("asks for the reason before archiving from a card", async () => {
    vi.mocked(applications_service.list).mockResolvedValue({ type: EResult.SUCCESS, value: [MELI], status: 200 });
    vi.mocked(applications_service.archive).mockResolvedValue({ type: EResult.SUCCESS, value: { ...MELI, archived: true }, status: 201 });

    const user = userEvent.setup();
    renderWithClient(<BranchesView />);

    await user.click(await screen.findByRole("button", { name: "Archivar rama de Mercado Libre" }));
    const dialog = screen.getByRole("dialog", { name: "Archivar postulación" });
    expect(applications_service.archive).not.toHaveBeenCalled();
    await user.type(within(dialog).getByLabelText("Motivo"), "Acepté otra oferta");
    await user.click(within(dialog).getByRole("button", { name: "Archivar" }));

    await waitFor(() => expect(applications_service.archive).toHaveBeenCalledWith("app-1", { motivo: "Acepté otra oferta" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  }, 15000);

  it("asks for the target, clones, and goes to the new branch", async () => {
    vi.mocked(applications_service.list).mockResolvedValue({
      type: EResult.SUCCESS,
      value: [MELI],
      status: 200,
    });
    vi.mocked(applications_service.clone).mockResolvedValue({
      type: EResult.SUCCESS,
      value: application({ id: "app-1-clone" }),
      status: 201,
    });

    const user = userEvent.setup();
    renderWithClient(<BranchesView />);

    await screen.findByText("Mercado Libre");
    await user.click(await screen.findByRole("button", { name: "Clonar rama de Mercado Libre" }));
    const dialog = screen.getByRole("dialog", { name: "Clonar rama" });
    await user.type(within(dialog).getByLabelText("Empresa"), "Ualá");
    await user.type(within(dialog).getByLabelText("Rol"), "Frontend Lead");
    await user.click(within(dialog).getByRole("button", { name: "Crear copia" }));

    await waitFor(() => {
      expect(applications_service.clone).toHaveBeenCalledWith("app-1", { destino: "externa", company: "Ualá", role: "Frontend Lead" });
    });
    await waitFor(() => {
      expect(applications_service.list).toHaveBeenCalledTimes(2);
    });
    expect(push).toHaveBeenCalledWith("/branches/app-1-clone");
  }, 15000);

  it("opens the Nueva Rama dialog without crashing", async () => {
    vi.mocked(applications_service.list).mockResolvedValue({
      type: EResult.SUCCESS,
      value: [MELI],
      status: 200,
    });
    vi.mocked(cv_versions_service.list).mockResolvedValue({
      type: EResult.SUCCESS,
      value: [],
      status: 200,
    });

    const user = userEvent.setup();
    renderWithClient(<BranchesView />);

    await screen.findByText("Mercado Libre");
    await user.click(await screen.findByRole("button", { name: /Nueva Rama/i }));

    // If the techStack default regresses to an array, RHF throws on mount and
    // this assertion never resolves — the dialog title proves it mounted cleanly.
    expect(await screen.findByText("Registra un nuevo proceso de postulación.")).toBeInTheDocument();
    expect(screen.getByLabelText("Stack (separado por coma)")).toBeInTheDocument();
  }, 15000);

  it("lists only the branches of the CV version in the URL, and offers to remove the filter", async () => {
    const conPerfil = application({ id: "app-5", company: "Deel", cvVersion: "v3.0 — Data", cvVersionId: "a3333333-3333-4333-8333-333333333333" });
    vi.mocked(applications_service.list).mockResolvedValue({ type: EResult.SUCCESS, value: [MELI, conPerfil], status: 200 });

    renderWithClient(<BranchesView cvVersionId={conPerfil.cvVersionId} />);

    expect(await screen.findByText("Deel")).toBeInTheDocument();
    expect(screen.queryByText("Mercado Libre")).not.toBeInTheDocument();
    expect(screen.getByText("Perfil: v3.0 — Data")).toBeInTheDocument();
    expect(screen.getByText("1 proceso")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Quitar" })).toHaveAttribute("href", "/branches");
  });

  it("says so when the CV version in the URL has no branch", async () => {
    vi.mocked(applications_service.list).mockResolvedValue({ type: EResult.SUCCESS, value: [MELI], status: 200 });

    renderWithClient(<BranchesView cvVersionId="a4444444-4444-4444-8444-444444444444" />);

    expect(await screen.findByText("Este perfil todavía no tiene ramas")).toBeInTheDocument();
    expect(screen.queryByText("Mercado Libre")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Quitar" })).toHaveAttribute("href", "/branches");
  });

  it("hides Nueva Rama when the session lacks branch.create", async () => {
    vi.mocked(auth_service.me).mockResolvedValue({
      type: EResult.SUCCESS,
      value: sessionWith(ALL_POSTULANTE_CODES.filter((codigo) => codigo !== "branch.create")),
      status: 200,
    });
    vi.mocked(applications_service.list).mockResolvedValue({
      type: EResult.SUCCESS,
      value: [MELI],
      status: 200,
    });

    renderWithClient(<BranchesView />);

    // The clone icon only renders once the session has loaded, so the absence below is not a race.
    expect(await screen.findByTitle("Clonar rama")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Nueva Rama/i })).not.toBeInTheDocument();
    expect(cv_versions_service.list).not.toHaveBeenCalled();
  }, 15000);

  it("offers no icon to the Postulante of a published branch", async () => {
    vi.mocked(applications_service.list).mockResolvedValue({
      type: EResult.SUCCESS,
      value: [MELI, application({ id: "app-4", company: "Deel", responsable: RECLUTADORA, puedeGestionar: false })],
      status: 200,
    });

    renderWithClient(<BranchesView />);

    // The external card's icons prove the permissions are loaded.
    expect(await screen.findByRole("button", { name: "Archivar rama de Mercado Libre" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Archivar rama de Deel" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Clonar rama de Deel" })).not.toBeInTheDocument();
    expect(screen.queryByText("Ada Lovelace")).not.toBeInTheDocument();
  }, 15000);

  it("names the candidate on the responsible Recruiter's cards", async () => {
    vi.mocked(auth_service.me).mockResolvedValue({ type: EResult.SUCCESS, value: sessionWith(RECRUITER_CODES), status: 200 });
    vi.mocked(applications_service.list).mockResolvedValue({
      type: EResult.SUCCESS,
      value: [application({ id: "app-4", company: "Deel", responsable: RECLUTADORA, puedeGestionar: true })],
      status: 200,
    });

    renderWithClient(<BranchesView />);

    expect(await screen.findByText("Ada Lovelace")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Clonar rama de Deel" })).toBeInTheDocument();
  }, 15000);
});
