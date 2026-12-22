import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { errorResult, okResult } from "@/test/api-error-fixture";
import { application, RECLUTADORA } from "@/test/application-fixture";
import { renderWithClient } from "@/test/test-utils";

vi.mock("@/services/applications.service", () => ({ applications_service: { archive: vi.fn() } }));

import { applications_service } from "@/services/applications.service";
import { ArchiveBranchDialog } from "./archive-branch-dialog";
import { AVISO_TEXTO_PRIVADO } from "./aviso-texto-privado";

const EXTERNA = application();

describe("ArchiveBranchDialog", () => {
  const onClose = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(applications_service.archive).mockResolvedValue(okResult(application({ archived: true })));
  });

  it("needs a reason, then archives and closes", async () => {
    const user = userEvent.setup();
    renderWithClient(<ArchiveBranchDialog app={EXTERNA} onClose={onClose} />);
    expect(screen.getByRole("dialog", { name: "Archivar postulación" })).toHaveAccessibleDescription("Sale de los tableros y conserva su historial.");

    await user.type(screen.getByLabelText("Motivo"), "   ");
    await user.click(screen.getByRole("button", { name: "Archivar" }));

    expect(await screen.findByText("Ingresá el motivo")).toBeInTheDocument();
    expect(applications_service.archive).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Motivo"), "Acepté otra oferta");
    await user.click(screen.getByRole("button", { name: "Archivar" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(applications_service.archive).toHaveBeenCalledWith(EXTERNA.id, { motivo: "Acepté otra oferta" });
  });

  it("says who reads the reason only on a published branch", () => {
    renderWithClient(<ArchiveBranchDialog app={application({ responsable: RECLUTADORA })} onClose={onClose} />);

    expect(screen.getByText(AVISO_TEXTO_PRIVADO)).toBeInTheDocument();
  });

  it("shows why the API refused and stays open", async () => {
    vi.mocked(applications_service.archive).mockResolvedValue(errorResult(409, { codigo: "POSTULACION_ARCHIVADA", message: "Esta postulación está archivada." }));
    const user = userEvent.setup();
    renderWithClient(<ArchiveBranchDialog app={EXTERNA} onClose={onClose} />);

    await user.type(screen.getByLabelText("Motivo"), "Otra vez");
    await user.click(screen.getByRole("button", { name: "Archivar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Esta postulación está archivada.");
    expect(onClose).not.toHaveBeenCalled();
  });
});
