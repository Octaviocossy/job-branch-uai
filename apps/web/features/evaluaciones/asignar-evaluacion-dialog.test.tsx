import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { errorResult, okResult } from "@/test/api-error-fixture";
import { application, RECLUTADORA } from "@/test/application-fixture";
import { evaluacion } from "@/test/evaluacion-fixture";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { plantillaResumen } from "@/test/plantilla-fixture";
import { renderWithClient } from "@/test/test-utils";

vi.mock("@/services/evaluaciones.service", () => ({ evaluaciones_service: { plantillas: vi.fn(), asignar: vi.fn() } }));

import { evaluaciones_service } from "@/services/evaluaciones.service";
import { AsignarEvaluacionDialog } from "./asignar-evaluacion-dialog";

const APP = application({ responsable: RECLUTADORA });
const REACT = plantillaResumen();
const LOCAL = "2027-01-10T18:00";
const onClose = vi.fn();

const confirmar = () => screen.getByRole("button", { name: "Confirmar y asignar" });

async function completar(user: ReturnType<typeof userEvent.setup>) {
  await user.selectOptions(await screen.findByLabelText("Plantilla"), REACT.id);
  fireEvent.change(screen.getByLabelText("Fecha límite de entrega"), { target: { value: LOCAL } });
}

describe("AsignarEvaluacionDialog", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(evaluaciones_service.plantillas).mockResolvedValue(okResult([REACT]));
    vi.mocked(evaluaciones_service.asignar).mockResolvedValue(okResult(evaluacion()));
  });

  it("shows the Postulante and, once a template is chosen, its duration and technologies", async () => {
    const user = userEvent.setup();
    renderWithClient(<AsignarEvaluacionDialog app={APP} onClose={onClose} />);

    await completar(user);

    expect(evaluaciones_service.plantillas).toHaveBeenCalledWith(APP.id, expect.anything());
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText("45 min")).toBeInTheDocument();
    expect(screen.getByText("TypeScript")).toBeInTheDocument();
    expect(screen.getByText(/La asignación no se puede cancelar ni cambiar/)).toBeInTheDocument();
  });

  it("sends the deadline as an instant with its zone, then closes", async () => {
    const user = userEvent.setup();
    renderWithClient(<AsignarEvaluacionDialog app={APP} onClose={onClose} />);

    await completar(user);
    await user.click(confirmar());

    const fechaLimite = new Date(LOCAL).toISOString();
    expect(fechaLimite).toMatch(/Z$/);
    expect(evaluaciones_service.asignar).toHaveBeenCalledWith({ ramaId: APP.id, plantillaId: REACT.id, fechaLimite });
    expect(onClose).toHaveBeenCalled();
  });

  it("shows the server's refusal and stays open", async () => {
    const user = userEvent.setup();
    vi.mocked(evaluaciones_service.asignar).mockResolvedValue(errorResult(409, { codigo: "EVALUACION_VIGENTE", message: "Ya existe una evaluación en curso para esta plantilla" }));
    renderWithClient(<AsignarEvaluacionDialog app={APP} onClose={onClose} />);

    await completar(user);
    await user.click(confirmar());

    expect(await screen.findByRole("alert")).toHaveTextContent("Ya existe una evaluación en curso para esta plantilla");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("says no active template matches the vacancy", async () => {
    vi.mocked(evaluaciones_service.plantillas).mockResolvedValue(okResult([]));
    renderWithClient(<AsignarEvaluacionDialog app={APP} onClose={onClose} />);

    expect(await screen.findByText("Ninguna plantilla activa comparte tecnologías con esta vacante.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirmar y asignar" })).not.toBeInTheDocument();
  });
});
