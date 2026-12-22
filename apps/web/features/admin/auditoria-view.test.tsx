import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type BranchAuditReportItem, EResult, type SessionAuditReportItem } from "@/models";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { ADMINISTRADOR_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { clearAuthToken, setAuthToken } from "@/utilities/auth-token.utility";

vi.mock("@/services/audit.service", () => ({ audit_service: { branches: vi.fn(), sessions: vi.fn() } }));
vi.mock("@/services/auth.service", () => ({ auth_service: { me: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn() } }));
vi.mock("@/utilities/save-file.utility", () => ({ saveAs: vi.fn() }));

import { AuditoriaView } from "@/features/admin/auditoria-view";
import { audit_service } from "@/services/audit.service";
import { auth_service } from "@/services/auth.service";
import { saveAs } from "@/utilities/save-file.utility";

const REASIGNACION: BranchAuditReportItem = {
  id: "a1",
  action: "BRANCH_REASSIGNED",
  occurredAt: "2026-12-22T18:05:00.000Z",
  actor: { usuarioId: "u1", nombre: "Admin Uno", email: "admin@jobbranch.test" },
  branch: { id: "b1", company: "Acme", role: "Backend Engineer", postulante: "Juana Paz" },
  hito: "Asignación de responsable",
  before: { recruiterUsuarioId: "Ana Ruiz", status: "RRHH", archived: false },
  after: { recruiterUsuarioId: "Bruno Sosa", status: "RRHH", archived: false },
};

const FALLIDO: SessionAuditReportItem = { id: "s1", action: "LOGIN_FAILED", occurredAt: "2026-12-22T18:00:00.000Z", usuario: null, email: "nadie@mail.test" };

const reporte = <T,>(items: T[], total = items.length) => ({ type: EResult.SUCCESS as const, value: { items, total }, status: 200 });

describe("AuditoriaView", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.mocked(auth_service.me)
      .mockReset()
      .mockResolvedValue({ type: EResult.SUCCESS, value: sessionWith(ADMINISTRADOR_CODES), status: 200 });
    vi.mocked(audit_service.branches)
      .mockReset()
      .mockResolvedValue(reporte([REASIGNACION]));
    vi.mocked(audit_service.sessions)
      .mockReset()
      .mockResolvedValue(reporte([FALLIDO]));
    vi.mocked(saveAs).mockReset();
    setAuthToken("test-token");
  });

  afterEach(() => {
    clearAuthToken();
  });

  it("says who changed a branch, and its values before and after", async () => {
    renderWithClient(<AuditoriaView />);

    expect(await screen.findByText("Admin Uno")).toBeInTheDocument();
    expect(screen.getByText("Recruiter responsable: Ana Ruiz → Bruno Sosa")).toBeInTheDocument();
    const fila = screen.getByRole("cell", { name: "Recruiter responsable", hidden: true }).closest("tr") as HTMLElement;
    expect(within(fila).getByText("Ana Ruiz")).toBeInTheDocument();
    expect(within(fila).getByText("Bruno Sosa")).toBeInTheDocument();
  });

  it("shows the accesses, naming the email of an attempt without an account", async () => {
    const user = userEvent.setup();
    renderWithClient(<AuditoriaView />);

    await user.click(await screen.findByRole("button", { name: "Accesos" }));

    expect(await screen.findByText("nadie@mail.test")).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Intento fallido" })).toBeInTheDocument();
  });

  it("asks the API for what the filters say, and for everything again once cleared", async () => {
    const user = userEvent.setup();
    renderWithClient(<AuditoriaView />);
    await screen.findByText("Admin Uno");

    await user.type(screen.getByLabelText("Desde"), "2026-12-01");
    await user.type(screen.getByLabelText("Usuario"), "admin");
    await user.selectOptions(screen.getByLabelText("Acción"), "Responsable reasignado");
    await user.click(screen.getByRole("button", { name: "Filtrar" }));

    await waitFor(() =>
      expect(audit_service.branches).toHaveBeenLastCalledWith(
        { desde: "2026-12-01", hasta: undefined, usuario: "admin", accion: "BRANCH_REASSIGNED", pagina: 1, limite: 50 },
        expect.any(AbortSignal),
      ),
    );

    await user.click(screen.getByRole("button", { name: "Limpiar" }));
    await waitFor(() => expect(audit_service.branches).toHaveBeenLastCalledWith({ pagina: 1, limite: 50 }, expect.any(AbortSignal)));
  });

  it("moves through the pages", async () => {
    const user = userEvent.setup();
    vi.mocked(audit_service.branches).mockResolvedValue(reporte([REASIGNACION], 51));
    renderWithClient(<AuditoriaView />);

    expect(await screen.findByText("51 registros · Página 1 de 2")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Siguiente" }));

    expect(await screen.findByText("51 registros · Página 2 de 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Siguiente" })).toBeDisabled();
  });

  it("exports the rows to a file", async () => {
    const user = userEvent.setup();
    renderWithClient(<AuditoriaView />);
    await screen.findByText("Admin Uno");

    await user.click(screen.getByRole("button", { name: "Exportar a Excel (CSV)" }));

    await waitFor(() => expect(saveAs).toHaveBeenCalledOnce());
    const [archivo, nombre] = vi.mocked(saveAs).mock.calls[0] ?? [];
    expect(nombre).toMatch(/^auditoria-ramas-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(await archivo?.text()).toContain("Recruiter responsable: Ana Ruiz → Bruno Sosa");
  });

  it("shows no report of accesses without its permission", async () => {
    vi.mocked(auth_service.me).mockResolvedValue({ type: EResult.SUCCESS, value: sessionWith(["auditReport.viewBranches"]), status: 200 });
    renderWithClient(<AuditoriaView />);

    await screen.findByText("Admin Uno");
    expect(screen.queryByRole("button", { name: "Accesos" })).not.toBeInTheDocument();
  });
});
