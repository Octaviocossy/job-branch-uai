import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PostulanteConPerfil } from "@/models";
import { errorResult, okResult } from "@/test/api-error-fixture";
import { application } from "@/test/application-fixture";
import { renderWithClient } from "@/test/test-utils";
import { publicacion } from "@/test/vacante-fixture";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/services/postulantes.service", () => ({ postulantes_service: { list: vi.fn() } }));
vi.mock("@/services/vacantes.service", () => ({ vacantes_service: { agregarCandidato: vi.fn() } }));

import { postulantes_service } from "@/services/postulantes.service";
import { vacantes_service } from "@/services/vacantes.service";
import { AgregarCandidatoDialog } from "./agregar-candidato-dialog";

const VACANTE = publicacion();

const ADA: PostulanteConPerfil = {
  usuarioId: "5f1c1f0e-8f3a-4d1e-9c55-3d2a9a7e2b10",
  nombre: "Ada Lovelace",
  perfil: { nombre: "v2.0", enfoque: "Frontend", tecnologias: ["React"] },
};
const ALAN: PostulanteConPerfil = {
  usuarioId: "6f1c1f0e-8f3a-4d1e-9c55-3d2a9a7e2b10",
  nombre: "Alan Turing",
  perfil: { nombre: "v1.0", enfoque: "Backend", tecnologias: ["Go"] },
};

describe("AgregarCandidatoDialog", () => {
  const onClose = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(postulantes_service.list).mockResolvedValue(okResult({ items: [ADA, ALAN] }));
  });

  it("lists each candidate with their Output Profile and filters by name or technology", async () => {
    const user = userEvent.setup();
    renderWithClient(<AgregarCandidatoDialog vacante={VACANTE} onClose={onClose} />);

    expect(await screen.findByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText("v2.0 · Frontend")).toBeInTheDocument();

    const busqueda = screen.getByLabelText("Buscar por nombre o tecnología");
    await user.type(busqueda, "go");
    expect(screen.getByText("Alan Turing")).toBeInTheDocument();
    expect(screen.queryByText("Ada Lovelace")).not.toBeInTheDocument();

    await user.clear(busqueda);
    await user.type(busqueda, "ada");
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.queryByText("Alan Turing")).not.toBeInTheDocument();

    await user.clear(busqueda);
    await user.type(busqueda, "cobol");
    expect(screen.getByText("Ningún candidato coincide con la búsqueda.")).toBeInTheDocument();
  });

  it("adds the chosen candidate and goes to the new branch", async () => {
    const rama = application();
    vi.mocked(vacantes_service.agregarCandidato).mockResolvedValue(okResult(rama));
    const user = userEvent.setup();
    renderWithClient(<AgregarCandidatoDialog vacante={VACANTE} onClose={onClose} />);

    await user.click(await screen.findByRole("button", { name: "Agregar a Alan Turing" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith(`/branches/${rama.id}`));
    expect(vacantes_service.agregarCandidato).toHaveBeenCalledWith(VACANTE.id, { postulanteId: ALAN.usuarioId });
  });

  it("shows why the API refused the candidate", async () => {
    vi.mocked(vacantes_service.agregarCandidato).mockResolvedValue(
      errorResult(409, { codigo: "YA_POSTULADO", message: "Ya hay una postulación activa de esa persona a esta vacante." }),
    );
    const user = userEvent.setup();
    renderWithClient(<AgregarCandidatoDialog vacante={VACANTE} onClose={onClose} />);

    await user.click(await screen.findByRole("button", { name: "Agregar a Ada Lovelace" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Ya hay una postulación activa de esa persona a esta vacante.");
    expect(push).not.toHaveBeenCalled();
  });

  it("says when nobody has an Output Profile yet", async () => {
    vi.mocked(postulantes_service.list).mockResolvedValue(okResult({ items: [] }));

    renderWithClient(<AgregarCandidatoDialog vacante={VACANTE} onClose={onClose} />);

    expect(await screen.findByText("Todavía no hay candidatos con un perfil de salida.")).toBeInTheDocument();
  });
});
