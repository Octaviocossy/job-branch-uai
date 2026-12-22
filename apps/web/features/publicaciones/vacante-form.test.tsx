import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { errorResult, okResult } from "@/test/api-error-fixture";
import { renderWithClient } from "@/test/test-utils";
import { publicacion, vacanteDetalle } from "@/test/vacante-fixture";

vi.mock("@/services/vacantes.service", () => ({ vacantes_service: { alcance: vi.fn(), create: vi.fn(), update: vi.fn(), view: vi.fn() } }));

import { vacantes_service } from "@/services/vacantes.service";
import { EditarVacanteView } from "./editar-vacante-view";
import { VacanteForm } from "./vacante-form";

const BORRADOR = publicacion({ estado: "Borrador" });

async function completar(user: ReturnType<typeof userEvent.setup>) {
  fireEvent.change(screen.getByLabelText("Título del puesto *"), { target: { value: "Senior Frontend Engineer" } });
  fireEvent.change(screen.getByLabelText("Empresa *"), { target: { value: "Globant" } });
  fireEvent.change(screen.getByLabelText("Descripción *"), { target: { value: "Interfaces" } });
  await user.type(screen.getByLabelText(/Tecnologías requeridas/), "typesc{Enter}react{Enter}");
  await user.selectOptions(screen.getByLabelText("Modalidad *"), "Remoto");
  await user.selectOptions(screen.getByLabelText("Seniority *"), "Senior");
  fireEvent.change(screen.getByLabelText("Fecha de vencimiento *"), { target: { value: "2099-10-30" } });
}

describe("VacanteForm", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(vacantes_service.alcance).mockResolvedValue(okResult({ cantidad: 18 }));
  });

  it("marks every missing field when publishing, and sends nothing", async () => {
    const user = userEvent.setup();
    renderWithClient(<VacanteForm />);

    await user.click(screen.getByRole("button", { name: "Publicar vacante" }));

    for (const label of ["Título del puesto *", "Empresa *", "Descripción *", /Tecnologías requeridas/, "Modalidad *", "Seniority *", "Fecha de vencimiento *"]) {
      expect(screen.getByLabelText(label)).toHaveAttribute("aria-invalid", "true");
    }
    expect(vacantes_service.create).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Empresa *"), "G");
    expect(screen.getByLabelText("Empresa *")).toHaveAttribute("aria-invalid", "false");
    expect(screen.getByLabelText("Título del puesto *")).toHaveAttribute("aria-invalid", "true");
  });

  it("saves an incomplete draft, and updates that same draft the next time", async () => {
    const user = userEvent.setup();
    vi.mocked(vacantes_service.create).mockResolvedValue(okResult(BORRADOR));
    vi.mocked(vacantes_service.update).mockResolvedValue(okResult(BORRADOR));
    renderWithClient(<VacanteForm />);

    await user.type(screen.getByLabelText("Título del puesto *"), "QA");
    await user.click(screen.getByRole("button", { name: "Guardar borrador" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Borrador guardado");
    expect(vacantes_service.create).toHaveBeenCalledWith(expect.objectContaining({ publicar: false, titulo: "QA", modalidad: null, fechaVencimiento: null }));

    await user.click(screen.getByRole("button", { name: "Guardar borrador" }));
    expect(vacantes_service.update).toHaveBeenCalledWith(BORRADOR.id, expect.objectContaining({ publicar: false }));
    expect(vacantes_service.create).toHaveBeenCalledTimes(1);
  });

  it("shows the preview and the live reach, publishes and confirms it", async () => {
    const user = userEvent.setup();
    vi.mocked(vacantes_service.create).mockResolvedValue(okResult(publicacion()));
    renderWithClient(<VacanteForm />);

    await completar(user);
    expect(screen.getByRole("region", { name: "Vista previa para postulantes" })).toHaveTextContent("Globant · Remoto · Senior");
    expect(await screen.findByText("18")).toBeInTheDocument();
    expect(vacantes_service.alcance).toHaveBeenLastCalledWith({ tecnologias: ["TypeScript", "React"], modalidad: "Remoto", seniority: "Senior" }, expect.anything());

    await user.click(screen.getByRole("button", { name: "Publicar vacante" }));

    expect(vacantes_service.create).toHaveBeenCalledWith({
      publicar: true,
      titulo: "Senior Frontend Engineer",
      empresa: "Globant",
      descripcion: "Interfaces",
      tecnologias: ["React", "TypeScript"],
      modalidad: "Remoto",
      seniority: "Senior",
      fechaVencimiento: "2099-10-30",
    });
    expect(await screen.findByRole("status")).toHaveTextContent('Publicaste "Senior Frontend Engineer"');
  });

  it("marks the date when the API says it is not in the future", async () => {
    const user = userEvent.setup();
    vi.mocked(vacantes_service.create).mockResolvedValue(
      errorResult(400, { codigo: "FECHA_VENCIMIENTO_INVALIDA", message: "La fecha de vencimiento debe ser posterior a hoy", campos: ["fechaVencimiento"] }),
    );
    renderWithClient(<VacanteForm />);

    await completar(user);
    await user.click(screen.getByRole("button", { name: "Publicar vacante" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("La fecha de vencimiento debe ser posterior a hoy");
    expect(screen.getByLabelText("Fecha de vencimiento *")).toHaveAttribute("aria-invalid", "true");
  });
});

describe("EditarVacanteView", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(vacantes_service.alcance).mockResolvedValue(okResult({ cantidad: 0 }));
  });

  it("starts from the stored draft and keeps the confirmation after publishing", async () => {
    const user = userEvent.setup();
    vi.mocked(vacantes_service.view)
      .mockResolvedValueOnce(okResult(vacanteDetalle({ estado: "Borrador" })))
      .mockResolvedValue(okResult(vacanteDetalle()));
    vi.mocked(vacantes_service.update).mockResolvedValue(okResult(publicacion()));
    renderWithClient(<EditarVacanteView id={BORRADOR.id} />);

    expect(await screen.findByLabelText("Título del puesto *")).toHaveValue("Senior Frontend Engineer");
    expect(screen.getByRole("button", { name: "Quitar React" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Publicar vacante" }));

    expect(vacantes_service.update).toHaveBeenCalledWith(BORRADOR.id, expect.objectContaining({ publicar: true }));
    expect(await screen.findByRole("status")).toHaveTextContent("Publicaste");
  });

  it("refuses to edit a vacancy that is no longer a draft", async () => {
    vi.mocked(vacantes_service.view).mockResolvedValue(okResult(vacanteDetalle()));
    renderWithClient(<EditarVacanteView id={BORRADOR.id} />);

    expect(await screen.findByText("Solo se puede editar un borrador.")).toBeInTheDocument();
  });
});
