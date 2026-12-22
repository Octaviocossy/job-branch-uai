import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Application, FollowupItem, Hito } from "@/models";
import { EResult } from "@/models";
import { application, RECLUTADORA } from "@/test/application-fixture";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { ALL_POSTULANTE_CODES, RECRUITER_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { clearAuthToken, setAuthToken } from "@/utilities/auth-token.utility";

vi.mock("@/services/applications.service", () => ({
  applications_service: { list: vi.fn(), getById: vi.fn(), create: vi.fn(), clone: vi.fn(), archive: vi.fn(), addHito: vi.fn() },
}));

vi.mock("@/services/followup.service", () => ({
  followup_service: { list: vi.fn(), markDone: vi.fn() },
}));

vi.mock("@/services/auth.service", () => ({
  auth_service: { me: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn() },
}));

import { DashboardView } from "@/features/dashboard/dashboard-view";
import { applications_service } from "@/services/applications.service";
import { auth_service } from "@/services/auth.service";
import { followup_service } from "@/services/followup.service";

const OLD_DATE = "2000-01-01";
const TODAY = new Date().toISOString().slice(0, 10);

function card(overrides: Partial<Application>): Application {
  return application({ cvVersion: "v1.0 — General", appliedDate: OLD_DATE, lastUpdated: OLD_DATE, techStack: ["React"], ...overrides });
}

/** The Hito that last moved a branch, which is what the dashboard orders by. */
function movedAt(registradoEn: string): Hito[] {
  return [
    {
      id: "e1111111-1111-4111-8111-111111111111",
      ramaId: "b1111111-1111-4111-8111-111111111111",
      tipo: "Postulación",
      date: registradoEn.slice(0, 10),
      status: "Enviado",
      registradoEn,
      emisor: { usuarioId: null, nombre: "SYSTEM" },
      tieneFeedback: false,
    },
  ];
}

const ENVIADO = card({ id: "app-1", status: "Enviado" });
/** A published branch as old as the others: its Postulante cannot act on it, so the follow-up does not list it. */
const ENTREVISTA = card({ id: "app-2", company: "Globant", role: "React Developer", status: "Entrevista Técnica", responsable: RECLUTADORA, puedeGestionar: false });
const OFERTA = card({ id: "app-3", company: "Deel", role: "Backend Developer", status: "Oferta", lastUpdated: TODAY, techStack: ["Go"] });
const ARCHIVED = card({ id: "app-4", company: "OldCo", role: "Backend Developer", status: "Enviado", techStack: ["Go"], archived: true });

function listReturns(applications: Application[]) {
  vi.mocked(applications_service.list).mockResolvedValue({ type: EResult.SUCCESS, value: applications, status: 200 });
}

function followupLists(applications: Application[]) {
  const items: FollowupItem[] = applications.map((app) => ({
    ramaId: app.id,
    company: app.company,
    role: app.role,
    status: app.status,
    lastUpdated: app.lastUpdated,
    daysSince: 20,
    urgency: "critical",
    contacto: null,
  }));

  vi.mocked(followup_service.list).mockResolvedValue({
    type: EResult.SUCCESS,
    value: { items, summary: { critical: items.length, warn: 0, ok: 0 }, thresholds: { warn: 7, critical: 15 } },
    status: 200,
  });
}

function signIn(codes: string[]) {
  vi.mocked(auth_service.me).mockResolvedValue({ type: EResult.SUCCESS, value: sessionWith(codes), status: 200 });
}

/** The branch rows of "Ramas Activas", in the order they are shown. */
const rows = () =>
  screen
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"))
    .filter((href) => href?.startsWith("/branches/"));

describe("DashboardView", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.mocked(applications_service.list).mockReset();
    vi.mocked(followup_service.list).mockReset();
    vi.mocked(auth_service.me).mockReset();
    signIn(ALL_POSTULANTE_CODES);
    followupLists([]);
    setAuthToken("test-token");
  });

  afterEach(() => {
    clearAuthToken();
  });

  it("counts active processes and offers, and takes the ghosting risk from the follow-up list", async () => {
    listReturns([ENVIADO, ENTREVISTA, OFERTA, ARCHIVED]);
    followupLists([ENVIADO]);

    renderWithClient(<DashboardView />);

    expect(await screen.findByText("Alertas Anti-Ghosting")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("Ofertas").closest("div")?.parentElement).toHaveTextContent("1");
    expect(screen.getByText("Riesgo Ghosting").closest("div")?.parentElement).toHaveTextContent("1");
    expect(screen.getAllByText("ghosting")).toHaveLength(1);
    expect(screen.getByText("Mercado Libre", { selector: "span" })).toBeInTheDocument();
    expect(screen.queryByText("Globant", { selector: "span" })).not.toBeInTheDocument();
  });

  it("shows the longest wait first, in the rows and in each column, even when the API returns it last", async () => {
    const newer = Array.from({ length: 6 }, (_, i) => card({ id: `newer-${i}`, company: `Newer ${i}`, status: "Enviado", timeline: movedAt(`2024-03-0${i + 1}T12:00:00.000Z`) }));
    const oldest = card({ id: "oldest", company: "Oldest Co", status: "Enviado", timeline: movedAt("2024-01-01T12:00:00.000Z") });
    listReturns([...newer, oldest]);

    renderWithClient(<DashboardView />);

    expect(await screen.findByRole("button", { name: /Enviado/ })).toBeInTheDocument();
    // Six rows: the seventh the API sent is first, and the newest is the one cut.
    expect(rows()).toEqual(["/branches/oldest", ...[0, 1, 2, 3, 4].map((i) => `/branches/newer-${i}`)]);
    expect(within(screen.getByRole("button", { name: /Enviado/ })).getByText("Oldest Co")).toBeInTheDocument();
  });

  it("puts a process that is over after the ones still waiting", async () => {
    const over = card({ id: "over", status: "Rechazado", timeline: movedAt("2023-01-01T12:00:00.000Z") });
    const waiting = card({ id: "waiting", status: "RRHH", timeline: movedAt("2024-01-01T12:00:00.000Z") });
    listReturns([over, waiting]);

    renderWithClient(<DashboardView />);

    expect(await screen.findByText("Pipeline Visual")).toBeInTheDocument();
    expect(rows()).toEqual(["/branches/waiting", "/branches/over"]);
  });

  it("points a Postulante without active processes to the vacancies", async () => {
    listReturns([ARCHIVED]);

    renderWithClient(<DashboardView />);

    expect(await screen.findByText("Todavía no tenés procesos activos.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Buscá una vacante y postulate." })).toHaveAttribute("href", "/vacantes");
    expect(screen.queryByText("No tenés procesos activos a tu cargo.")).not.toBeInTheDocument();
  });

  it("tells a Recruiter without active processes that none is in their charge", async () => {
    signIn(RECRUITER_CODES);
    listReturns([]);

    renderWithClient(<DashboardView />);

    expect(await screen.findByText("No tenés procesos activos a tu cargo.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Buscá una vacante y postulate." })).not.toBeInTheDocument();
  });
});
