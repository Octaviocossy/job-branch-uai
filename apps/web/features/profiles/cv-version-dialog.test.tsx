import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EResult } from "@/models";
import { cvVersion } from "@/test/cv-version-fixture";
import { renderWithClient } from "@/test/test-utils";

vi.mock("@/services/cv-versions.service", () => ({ cv_versions_service: { create: vi.fn(), update: vi.fn() } }));

import { CvVersionDialog } from "@/features/profiles/cv-version-dialog";
import { cv_versions_service } from "@/services/cv-versions.service";

const LIBRE = cvVersion({ tags: ["node", "sql"], cartaPresentacion: "Estimados: me interesa.", archivoNombre: "cv.pdf" });
const USADA = { ...LIBRE, rendimiento: { applications: 1, interviews: 0 } };
const GUARDADA = { type: EResult.SUCCESS as const, value: LIBRE, status: 200 };

const campo = (nombre: RegExp) => screen.getByRole("textbox", { name: nombre });
const carta = () => campo(/Carta de presentación/);

describe("CvVersionDialog", () => {
  const onClose = vi.fn();

  beforeEach(() => {
    onClose.mockReset();
    vi.mocked(cv_versions_service.create).mockReset().mockResolvedValue(GUARDADA);
    vi.mocked(cv_versions_service.update).mockReset().mockResolvedValue(GUARDADA);
  });

  it("creates a version with its trimmed cover letter", async () => {
    const user = userEvent.setup();
    renderWithClient(<CvVersionDialog onClose={onClose} />);

    await user.type(campo(/Nombre/), "v2");
    await user.type(campo(/Foco/), "Backend");
    await user.type(carta(), "  Hola  ");
    await user.click(screen.getByRole("button", { name: "Crear versión" }));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
    expect(cv_versions_service.create).toHaveBeenCalledWith({ name: "v2", focus: "Backend", cartaPresentacion: "Hola" });
  });

  it("creates a version without a letter when it is left blank", async () => {
    const user = userEvent.setup();
    renderWithClient(<CvVersionDialog onClose={onClose} />);

    await user.type(campo(/Nombre/), "v2");
    await user.type(campo(/Foco/), "Backend");
    await user.type(carta(), "   ");
    await user.click(screen.getByRole("button", { name: "Crear versión" }));

    await waitFor(() => {
      expect(cv_versions_service.create).toHaveBeenCalled();
    });
    expect(vi.mocked(cv_versions_service.create).mock.calls[0]?.[0].cartaPresentacion).toBeUndefined();
  });

  it("removes the letter of a version by sending null", async () => {
    const user = userEvent.setup();
    renderWithClient(<CvVersionDialog version={LIBRE} onClose={onClose} />);

    await user.clear(carta());
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
    expect(cv_versions_service.update).toHaveBeenCalledWith(LIBRE.id, { cartaPresentacion: null });
  });

  it("sends only the fields that changed", async () => {
    const user = userEvent.setup();
    renderWithClient(<CvVersionDialog version={LIBRE} onClose={onClose} />);

    await user.clear(campo(/Nombre/));
    await user.type(campo(/Nombre/), "v1.1");
    await user.clear(campo(/Tags/));
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
    expect(cv_versions_service.update).toHaveBeenCalledWith(LIBRE.id, { name: "v1.1", tags: [] });
  });

  it("closes without calling the API when nothing changed", async () => {
    const user = userEvent.setup();
    renderWithClient(<CvVersionDialog version={LIBRE} onClose={onClose} />);

    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
    expect(cv_versions_service.update).not.toHaveBeenCalled();
  });

  it("keeps the name and the letter of a used version read-only, and still saves its focus", async () => {
    const user = userEvent.setup();
    renderWithClient(<CvVersionDialog version={USADA} onClose={onClose} />);

    expect(screen.getByText("Ya se usó en una postulación: para cambiarlos, creá una versión nueva.")).toBeInTheDocument();
    expect(campo(/Nombre/)).toHaveAttribute("readonly");
    expect(carta()).toHaveAttribute("readonly");
    expect(campo(/Foco/)).not.toHaveAttribute("readonly");

    await user.clear(campo(/Foco/));
    await user.type(campo(/Foco/), "Data");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
    expect(cv_versions_service.update).toHaveBeenCalledWith(USADA.id, { focus: "Data" });
  });

  it("stays open and shows the reason when the API refuses the change", async () => {
    vi.mocked(cv_versions_service.update).mockResolvedValue({ type: EResult.ERROR, value: { getUserMessage: () => "Esta versión ya se usó." } as never, status: 409 });

    const user = userEvent.setup();
    renderWithClient(<CvVersionDialog version={LIBRE} onClose={onClose} />);

    await user.clear(carta());
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Esta versión ya se usó.");
    expect(onClose).not.toHaveBeenCalled();
  });
});
