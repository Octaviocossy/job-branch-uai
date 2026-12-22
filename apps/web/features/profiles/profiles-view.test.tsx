import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type CvVersion, EResult } from "@/models";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { ALL_POSTULANTE_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { clearAuthToken, setAuthToken } from "@/utilities/auth-token.utility";

vi.mock("@/services/cv-versions.service", () => ({
  cv_versions_service: {
    list: vi.fn(),
    create: vi.fn(),
    uploadFile: vi.fn(),
    setOutputProfile: vi.fn(),
    archive: vi.fn(),
    unarchive: vi.fn(),
    update: vi.fn(),
    getFile: vi.fn(),
  },
}));

vi.mock("@/utilities/save-file.utility", () => ({ saveAs: vi.fn() }));

import { ProfilesView } from "@/features/profiles/profiles-view";
import { auth_service } from "@/services/auth.service";
import { cv_versions_service } from "@/services/cv-versions.service";
import { saveAs } from "@/utilities/save-file.utility";

vi.mock("@/services/auth.service", () => ({
  auth_service: { me: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn() },
}));

const disponible = {
  id: "cv1",
  name: "v1.0 — Fullstack General",
  focus: "General",
  tags: ["fullstack"],
  esPerfilSalida: false,
  estado: "disponible" as const,
  tamanioBytes: 245_760,
  createdAt: "2024-01-10",
  rendimiento: { applications: 4, interviews: 2 },
  snapshotVacanteId: null,
  archivoNombre: "cv.pdf",
  cartaPresentacion: null,
};

const seleccionadoSalida = {
  ...disponible,
  id: "cv2",
  name: "v2.1 — React + TypeScript",
  esPerfilSalida: true,
  estado: "seleccionado_salida" as const,
  rendimiento: { applications: 10, interviews: 8 },
};

const sinUsar = { ...disponible, id: "cv3", name: "v3.0 — Sin usar", rendimiento: { applications: 0, interviews: 0 } };

const archivada = { ...disponible, id: "cv4", name: "v0.9 — Vieja", estado: "archivado" as const };

function listar(...versiones: CvVersion[]) {
  vi.mocked(cv_versions_service.list).mockResolvedValue({ type: EResult.SUCCESS, value: versiones, status: 200 });
}

/** The card of a version, found by its name; the actions appear once the session's permissions are loaded. */
async function tarjeta(nombre: string) {
  await screen.findByRole("button", { name: /Nueva Versión/ });
  const card = (await screen.findByText(nombre, { selector: "p" })).closest<HTMLElement>("[data-testid='cv-version']");

  if (!card) {
    throw new Error(`No card for ${nombre}`);
  }

  return within(card);
}

describe("ProfilesView", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.mocked(cv_versions_service.list).mockReset();
    vi.mocked(cv_versions_service.setOutputProfile).mockReset();
    vi.mocked(cv_versions_service.archive).mockReset();
    vi.mocked(cv_versions_service.unarchive).mockReset();
    vi.mocked(cv_versions_service.getFile).mockReset();
    vi.mocked(saveAs).mockReset();
    vi.mocked(auth_service.me).mockReset();
    vi.mocked(auth_service.me).mockResolvedValue({ type: EResult.SUCCESS, value: sessionWith(ALL_POSTULANTE_CODES), status: 200 });
    setAuthToken("test-token");
  });

  afterEach(() => {
    clearAuthToken();
  });

  it("renders the best performer callout and each version's ROI", async () => {
    vi.mocked(cv_versions_service.list).mockResolvedValue({
      type: EResult.SUCCESS,
      value: [disponible, seleccionadoSalida],
      status: 200,
    });

    renderWithClient(<ProfilesView />);

    await waitFor(() => {
      expect(screen.getByText(/Mejor rendimiento/i)).toBeInTheDocument();
    });

    expect(screen.getAllByText("v2.1 — React + TypeScript").length).toBeGreaterThan(0);
    expect(screen.getByText("v1.0 — Fullstack General")).toBeInTheDocument();
  });

  it("shows the API error message when the list request fails", async () => {
    vi.mocked(cv_versions_service.list).mockResolvedValue({
      type: EResult.ERROR,
      value: { getUserMessage: () => "Error del servidor. Volvé a intentarlo más tarde." } as never,
      status: 500,
    });

    renderWithClient(<ProfilesView />);

    await waitFor(() => {
      expect(screen.getByText("Error del servidor. Volvé a intentarlo más tarde.")).toBeInTheDocument();
    });
  });

  it("shows the day a version was created, not the one before it", async () => {
    listar(disponible);
    renderWithClient(<ProfilesView />);

    expect((await tarjeta(disponible.name)).getByText("Creado 10 ene 2024")).toBeInTheDocument();
  });

  it("sets the output profile and invalidates the cv-versions query", async () => {
    vi.mocked(cv_versions_service.list).mockResolvedValue({
      type: EResult.SUCCESS,
      value: [disponible],
      status: 200,
    });
    vi.mocked(cv_versions_service.setOutputProfile).mockResolvedValue({
      type: EResult.SUCCESS,
      value: { ...disponible, esPerfilSalida: true, estado: "seleccionado_salida" },
      status: 200,
    });

    const user = userEvent.setup();
    renderWithClient(<ProfilesView />);

    const button = await screen.findByRole("button", { name: /Establecer como salida/i });
    await user.click(button);

    await waitFor(() => {
      expect(cv_versions_service.setOutputProfile).toHaveBeenCalledWith("cv1");
    });
  });

  it("says a version without applications has none, instead of showing a 0% ROI", async () => {
    listar(sinUsar);

    renderWithClient(<ProfilesView />);

    expect(await screen.findByText("Sin aplicaciones registradas")).toBeInTheDocument();
    expect(screen.queryByText("0%")).not.toBeInTheDocument();
    expect(screen.queryByText("ROI")).not.toBeInTheDocument();
  });

  it("says, under the figures of a used version, that an approved test counts as an interview", async () => {
    listar(disponible, sinUsar);

    renderWithClient(<ProfilesView />);

    expect((await tarjeta(disponible.name)).getByText("Un test aprobado cuenta como entrevista.")).toBeInTheDocument();
    expect((await tarjeta(sinUsar.name)).queryByText("Un test aprobado cuenta como entrevista.")).not.toBeInTheDocument();
  });

  it("offers the upload only on a version that no application uses", async () => {
    listar(disponible, sinUsar);

    renderWithClient(<ProfilesView />);

    const libre = await tarjeta(sinUsar.name);
    expect(libre.getByRole("button", { name: "Reemplazar archivo" })).toBeInTheDocument();

    const usada = await tarjeta(disponible.name);
    expect(usada.queryByRole("button", { name: /archivo$/ })).toHaveTextContent("Ver archivo");
    expect(usada.queryByRole("button", { name: /Subir archivo|Reemplazar archivo/ })).not.toBeInTheDocument();
    expect(usada.getByRole("link", { name: "Ver ramas" })).toHaveAttribute("href", "/branches?cvVersion=cv1");
  });

  it("offers no file to open on a version that has none", async () => {
    listar({ ...sinUsar, archivoNombre: null, estado: "borrador" });

    renderWithClient(<ProfilesView />);

    const card = await tarjeta(sinUsar.name);
    expect(card.getByRole("button", { name: "Subir archivo" })).toBeInTheDocument();
    expect(card.queryByRole("button", { name: "Ver archivo" })).not.toBeInTheDocument();
    // There is nothing to archive in a draft.
    expect(card.queryByRole("button", { name: "Archivar" })).not.toBeInTheDocument();
  });

  it("downloads the file under the name it was uploaded with", async () => {
    const blob = new Blob(["pdf"], { type: "application/pdf" });
    listar(sinUsar);
    vi.mocked(cv_versions_service.getFile).mockResolvedValue({ type: EResult.SUCCESS, value: blob, status: 200 });

    const user = userEvent.setup();
    renderWithClient(<ProfilesView />);
    await user.click((await tarjeta(sinUsar.name)).getByRole("button", { name: "Ver archivo" }));

    await waitFor(() => {
      expect(saveAs).toHaveBeenCalledWith(blob, "cv.pdf");
    });
    expect(cv_versions_service.getFile).toHaveBeenCalledWith("cv3");
  });

  it("says why when the file cannot be downloaded", async () => {
    listar(sinUsar);
    vi.mocked(cv_versions_service.getFile).mockResolvedValue({ type: EResult.ERROR, value: { getUserMessage: () => "No encontramos lo que buscabas." } as never, status: 404 });

    const user = userEvent.setup();
    renderWithClient(<ProfilesView />);
    await user.click((await tarjeta(sinUsar.name)).getByRole("button", { name: "Ver archivo" }));

    expect(await screen.findByText("No encontramos lo que buscabas.")).toBeInTheDocument();
    expect(saveAs).not.toHaveBeenCalled();
  });

  it("asks before archiving, and warns when the version is the Output Profile", async () => {
    listar(disponible, seleccionadoSalida);
    vi.mocked(cv_versions_service.archive).mockResolvedValue({ type: EResult.SUCCESS, value: { ...seleccionadoSalida, estado: "archivado" }, status: 201 });

    const user = userEvent.setup();
    renderWithClient(<ProfilesView />);

    await user.click((await tarjeta(disponible.name)).getByRole("button", { name: "Archivar" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("No se va a poder usar en nuevas postulaciones. Su historial se conserva.");
    expect(screen.getByRole("dialog")).not.toHaveTextContent("Es tu perfil de salida");
    await user.click(screen.getByRole("button", { name: "Cancelar" }));

    await user.click((await tarjeta(seleccionadoSalida.name)).getByRole("button", { name: "Archivar" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Es tu perfil de salida: los reclutadores no van a poder elegirte hasta que definas otro.");
    expect(cv_versions_service.archive).not.toHaveBeenCalled();

    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Archivar" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(cv_versions_service.archive).toHaveBeenCalledWith("cv2");
  });

  it("lists an archived version apart, with only the actions to unarchive and open it", async () => {
    listar(sinUsar, archivada);
    vi.mocked(cv_versions_service.unarchive).mockResolvedValue({ type: EResult.SUCCESS, value: { ...archivada, estado: "disponible" }, status: 201 });

    const user = userEvent.setup();
    renderWithClient(<ProfilesView />);

    const seccion = within(await screen.findByRole("region", { name: "Archivadas" }));
    const card = await tarjeta(archivada.name);
    expect(seccion.getByText(archivada.name)).toBeInTheDocument();
    expect(card.getAllByRole("button").map((button) => button.textContent)).toEqual(["Desarchivar", "Ver archivo"]);
    expect(card.queryByRole("link")).not.toBeInTheDocument();

    await user.click(card.getByRole("button", { name: "Desarchivar" }));

    await waitFor(() => {
      expect(cv_versions_service.unarchive).toHaveBeenCalledWith("cv4");
    });
  });
});
