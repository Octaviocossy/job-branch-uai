import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { errorResult, okResult } from "@/test/api-error-fixture";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { plantillaTest } from "@/test/plantilla-fixture";
import { RECRUITER_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { setAuthToken } from "@/utilities/auth-token.utility";

const push = vi.fn();
const replace = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }) }));
vi.mock("@/services/auth.service", () => ({ auth_service: { me: vi.fn() } }));
vi.mock("@/services/plantillas.service", () => ({
  plantillas_service: { view: vi.fn(), create: vi.fn(), update: vi.fn(), publicar: vi.fn(), derivar: vi.fn(), archivar: vi.fn(), descartar: vi.fn() },
}));

import { auth_service } from "@/services/auth.service";
import { plantillas_service } from "@/services/plantillas.service";
import { NuevaPlantillaView, PlantillaView } from "./plantilla-view";

const ACTIVA = plantillaTest();
const ARCHIVADA = plantillaTest({ estado: "Archivada" });
const BORRADOR = plantillaTest({ estado: "Borrador", fechaPublicacion: null });
const DERIVADA = plantillaTest({ id: "99999999-9999-4999-8999-999999999999", version: "1.1", estado: "Borrador", fechaPublicacion: null });

describe("PlantillaView", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.resetAllMocks();
    setAuthToken("test-token");
    vi.mocked(auth_service.me).mockResolvedValue(okResult(sessionWith(RECRUITER_CODES)));
  });

  it("shows an archived template without a form", async () => {
    vi.mocked(plantillas_service.view).mockResolvedValue(okResult(ARCHIVADA));
    renderWithClient(<PlantillaView id={ARCHIVADA.id} />);

    expect(await screen.findByRole("button", { name: "Derivar nueva versión" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Preguntas" })).toHaveTextContent("Usa una unión discriminada");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Guardar|Publicar|Archivar|Descartar/ })).not.toBeInTheDocument();
  });

  it("shows a template that was assigned without a form, and offers to derive from it", async () => {
    vi.mocked(plantillas_service.view).mockResolvedValue(okResult(plantillaTest({ evaluaciones: 1 })));
    renderWithClient(<PlantillaView id={ACTIVA.id} />);

    expect(await screen.findByRole("button", { name: "Derivar nueva versión" })).toBeInTheDocument();
    expect(screen.getByText(/ya tiene evaluaciones asignadas y no se puede editar/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Guardar/ })).not.toBeInTheDocument();
  });

  it("opens the new draft after deriving a version", async () => {
    const user = userEvent.setup();
    vi.mocked(plantillas_service.view).mockResolvedValue(okResult(ACTIVA));
    vi.mocked(plantillas_service.derivar).mockResolvedValue(okResult(DERIVADA));
    renderWithClient(<PlantillaView id={ACTIVA.id} />);

    await user.click(await screen.findByRole("button", { name: "Derivar nueva versión" }));

    expect(plantillas_service.derivar).toHaveBeenCalledWith(ACTIVA.id);
    expect(push).toHaveBeenCalledWith(`/plantillas/${DERIVADA.id}`);
  });

  it("archives an active template once confirmed, and then shows it read-only", async () => {
    const user = userEvent.setup();
    vi.mocked(plantillas_service.view).mockResolvedValueOnce(okResult(ACTIVA)).mockResolvedValue(okResult(ARCHIVADA));
    vi.mocked(plantillas_service.archivar).mockResolvedValue(okResult(ARCHIVADA));
    renderWithClient(<PlantillaView id={ACTIVA.id} />);

    await user.click(await screen.findByRole("button", { name: "Archivar" }));
    expect(plantillas_service.archivar).not.toHaveBeenCalled();
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Archivar plantilla" }));

    expect(await screen.findByText("Una plantilla archivada no se puede editar ni volver a activar.")).toBeInTheDocument();
    expect(plantillas_service.archivar).toHaveBeenCalledWith(ACTIVA.id);
  });

  it("discards a draft once confirmed and goes back to the bank", async () => {
    const user = userEvent.setup();
    vi.mocked(plantillas_service.view).mockResolvedValue(okResult(BORRADOR));
    vi.mocked(plantillas_service.descartar).mockResolvedValue(okResult(undefined));
    renderWithClient(<PlantillaView id={BORRADOR.id} />);

    await user.click(await screen.findByRole("button", { name: "Descartar" }));
    expect(screen.queryByRole("button", { name: "Derivar nueva versión" })).not.toBeInTheDocument();
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Descartar borrador" }));

    expect(plantillas_service.descartar).toHaveBeenCalledWith(BORRADOR.id);
    expect(push).toHaveBeenCalledWith("/plantillas");
    expect(plantillas_service.view).toHaveBeenCalledTimes(1);
  });

  it("says why an action was refused", async () => {
    const user = userEvent.setup();
    vi.mocked(plantillas_service.view).mockResolvedValue(okResult(ACTIVA));
    vi.mocked(plantillas_service.derivar).mockResolvedValue(errorResult(409, { codigo: "TRANSICION_INVALIDA", message: "No se puede derivar una plantilla en estado Borrador" }));
    renderWithClient(<PlantillaView id={ACTIVA.id} />);

    await user.click(await screen.findByRole("button", { name: "Derivar nueva versión" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("No se puede derivar una plantilla en estado Borrador");
    expect(push).not.toHaveBeenCalled();
  });

  it("offers the actions of a new template as soon as it is saved", async () => {
    const user = userEvent.setup();
    vi.mocked(plantillas_service.create).mockResolvedValue(okResult(BORRADOR));
    vi.mocked(plantillas_service.update).mockResolvedValue(okResult(BORRADOR));
    vi.mocked(plantillas_service.publicar).mockResolvedValue(okResult(ACTIVA));
    vi.mocked(plantillas_service.archivar).mockResolvedValue(okResult(ARCHIVADA));
    renderWithClient(<NuevaPlantillaView />);

    const guardar = await screen.findByRole("button", { name: "Guardar borrador" });
    expect(screen.queryByRole("button", { name: /Descartar|Archivar|Derivar/ })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "React avanzado" } });
    fireEvent.change(screen.getByLabelText("Duración (min)"), { target: { value: "45" } });
    fireEvent.change(screen.getByLabelText("Puntaje de aprobación"), { target: { value: "12" } });
    await user.click(guardar);
    expect(await screen.findByRole("button", { name: "Descartar" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Publicar" }));
    expect(await screen.findByRole("button", { name: "Derivar nueva versión" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Descartar" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Archivar" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Archivar plantilla" }));

    expect(plantillas_service.archivar).toHaveBeenCalledWith(ACTIVA.id);
    expect(replace).toHaveBeenCalledWith(`/plantillas/${ACTIVA.id}`);
  });
});
