import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { errorResult, okResult } from "@/test/api-error-fixture";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { RECRUITER_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { publicacion } from "@/test/vacante-fixture";
import { setAuthToken } from "@/utilities/auth-token.utility";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/services/auth.service", () => ({ auth_service: { me: vi.fn() } }));
vi.mock("@/services/postulantes.service", () => ({ postulantes_service: { list: vi.fn() } }));
vi.mock("@/services/vacantes.service", () => ({
  vacantes_service: { listMias: vi.fn(), pausar: vi.fn(), reanudar: vi.fn(), renovar: vi.fn(), cerrar: vi.fn(), descartar: vi.fn() },
}));

import { auth_service } from "@/services/auth.service";
import { postulantes_service } from "@/services/postulantes.service";
import { vacantes_service } from "@/services/vacantes.service";
import { PublicacionesView } from "./publicaciones-view";

const PUBLICADA = publicacion({ ramas: 12, ramasActivas: 3 });
const PAUSADA = publicacion({ id: "22222222-2222-4222-8222-222222222222", titulo: "Data Engineer", estado: "Pausada", ramas: 3 });
const BORRADOR = publicacion({ id: "33333333-3333-4333-8333-333333333333", titulo: "QA Automation", estado: "Borrador", fechaVencimiento: null });
const VENCIDA = publicacion({ id: "44444444-4444-4444-8444-444444444444", titulo: "DevOps Engineer", estado: "Vencida", ramas: 2, fechaVencimiento: "2026-09-20" });
const CERRADA = publicacion({ id: "55555555-5555-4555-8555-555555555555", titulo: "Mobile Developer", estado: "Cerrada", ramas: 9 });

const fila = (titulo: string) => screen.getByRole("row", { name: new RegExp(titulo) });

describe("PublicacionesView", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.resetAllMocks();
    setAuthToken("test-token");
    vi.mocked(auth_service.me).mockResolvedValue(okResult(sessionWith(RECRUITER_CODES)));
    vi.mocked(vacantes_service.listMias).mockResolvedValue(okResult({ items: [CERRADA, VENCIDA, BORRADOR, PAUSADA, PUBLICADA] }));
  });

  it("groups the vacancies by state and offers only the actions each state allows", async () => {
    renderWithClient(<PublicacionesView />);
    await screen.findByRole("button", { name: "Pausar Senior Frontend Engineer" });

    const titulos = screen
      .getAllByRole("row")
      .slice(1)
      .map((row) => within(row).getAllByRole("cell")[0]?.textContent);
    expect(titulos.map((titulo) => titulo?.replace("Remoto · Senior", ""))).toEqual([
      "Senior Frontend Engineer",
      "Data Engineer",
      "QA Automation",
      "DevOps Engineer",
      "Mobile Developer",
    ]);

    const acciones = (titulo: string) =>
      [...within(fila(titulo)).queryAllByRole("button"), ...within(fila(titulo)).queryAllByRole("link", { name: /^Editar/ })].map((el) => el.textContent);
    expect(acciones("Senior Frontend Engineer")).toEqual(["Agregar candidato", "Pausar", "Cerrar"]);
    expect(acciones("Data Engineer")).toEqual(["Reanudar", "Cerrar"]);
    expect(acciones("QA Automation")).toEqual(["Descartar", "Editar"]);
    expect(acciones("DevOps Engineer")).toEqual(["Renovar", "Cerrar"]);
    expect(acciones("Mobile Developer")).toEqual([]);
  });

  it("opens the candidates from a Publicada vacancy", async () => {
    const user = userEvent.setup();
    vi.mocked(postulantes_service.list).mockResolvedValue(okResult({ items: [] }));
    renderWithClient(<PublicacionesView />);

    await user.click(await screen.findByRole("button", { name: "Agregar candidato Senior Frontend Engineer" }));

    expect(screen.getByRole("dialog", { name: "Agregar candidato a Senior Frontend Engineer" })).toBeInTheDocument();
    expect(postulantes_service.list).toHaveBeenCalled();
  });

  it("hides Agregar candidato without vacante.addCandidate", async () => {
    vi.mocked(auth_service.me).mockResolvedValue(okResult(sessionWith(RECRUITER_CODES.filter((codigo) => codigo !== "vacante.addCandidate"))));
    renderWithClient(<PublicacionesView />);

    expect(await screen.findByRole("button", { name: "Pausar Senior Frontend Engineer" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Agregar candidato/ })).not.toBeInTheDocument();
  });

  it("counts the applications of the active vacancies only", async () => {
    renderWithClient(<PublicacionesView />);

    expect((await screen.findByText("Postulaciones recibidas")).parentElement).toHaveTextContent("17");
  });

  it("filters by state", async () => {
    const user = userEvent.setup();
    renderWithClient(<PublicacionesView />);

    await user.click(await screen.findByRole("button", { name: "Pausada · 1" }));

    expect(screen.getAllByRole("row")).toHaveLength(2);
    expect(fila("Data Engineer")).toBeInTheDocument();
  });

  it("says how many active ramas continue before closing, and closes once confirmed", async () => {
    const user = userEvent.setup();
    vi.mocked(vacantes_service.cerrar).mockResolvedValue(okResult(CERRADA));
    renderWithClient(<PublicacionesView />);

    await user.click(await screen.findByRole("button", { name: "Cerrar Senior Frontend Engineer" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Hay 3 ramas activas que seguirán su curso");
    expect(vacantes_service.cerrar).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Cerrar vacante" }));

    expect(vacantes_service.cerrar).toHaveBeenCalledWith(PUBLICADA.id, { confirmar: true });
    expect(await screen.findByRole("status")).toHaveTextContent('Cerraste "Senior Frontend Engineer"');
  });

  it("asks again when someone applied after the list was loaded", async () => {
    const user = userEvent.setup();
    vi.mocked(vacantes_service.cerrar).mockResolvedValueOnce(
      errorResult(409, { codigo: "RAMAS_ACTIVAS", message: "La vacante tiene 1 ramas activas que seguirán su curso", ramasActivas: 1 }),
    );
    renderWithClient(<PublicacionesView />);

    await user.click(await screen.findByRole("button", { name: "Cerrar Data Engineer" }));
    await user.click(screen.getByRole("button", { name: "Cerrar vacante" }));
    expect(vacantes_service.cerrar).toHaveBeenLastCalledWith(PAUSADA.id, { confirmar: false });
    expect(await screen.findByText(/Hay 1 rama activa que seguirá su curso/)).toBeInTheDocument();

    vi.mocked(vacantes_service.cerrar).mockResolvedValueOnce(okResult(CERRADA));
    await user.click(screen.getByRole("button", { name: "Cerrar vacante" }));
    expect(vacantes_service.cerrar).toHaveBeenLastCalledWith(PAUSADA.id, { confirmar: true });
  });

  it("discards a draft only after confirming", async () => {
    const user = userEvent.setup();
    vi.mocked(vacantes_service.descartar).mockResolvedValue(okResult(undefined));
    renderWithClient(<PublicacionesView />);

    await user.click(await screen.findByRole("button", { name: "Descartar QA Automation" }));
    expect(vacantes_service.descartar).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Descartar borrador" }));

    expect(vacantes_service.descartar).toHaveBeenCalledWith(BORRADOR.id);
  });

  it("renews with a new date and shows the reason when the API refuses it", async () => {
    const user = userEvent.setup();
    vi.mocked(vacantes_service.renovar).mockResolvedValue(
      errorResult(400, { codigo: "FECHA_VENCIMIENTO_INVALIDA", message: "La fecha de vencimiento debe ser posterior a hoy", campos: ["fechaVencimiento"] }),
    );
    renderWithClient(<PublicacionesView />);

    await user.click(await screen.findByRole("button", { name: "Renovar DevOps Engineer" }));
    await user.type(screen.getByLabelText("Nueva fecha de vencimiento"), "2020-01-01");
    await user.click(screen.getByRole("button", { name: "Renovar vacante" }));

    expect(vacantes_service.renovar).toHaveBeenCalledWith(VENCIDA.id, { fechaVencimiento: "2020-01-01" });
    expect(await screen.findByRole("alert")).toHaveTextContent("La fecha de vencimiento debe ser posterior a hoy");
  });

  it("pauses in one click and refreshes the list", async () => {
    const user = userEvent.setup();
    vi.mocked(vacantes_service.pausar).mockResolvedValue(okResult(PAUSADA));
    renderWithClient(<PublicacionesView />);

    await user.click(await screen.findByRole("button", { name: "Pausar Senior Frontend Engineer" }));

    expect(vacantes_service.pausar).toHaveBeenCalledWith(PUBLICADA.id);
    await waitFor(() => expect(vacantes_service.listMias).toHaveBeenCalledTimes(2));
  });
});
