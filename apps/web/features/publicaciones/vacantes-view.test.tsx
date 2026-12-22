import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { VacantesPublicadas } from "@/models";
import { errorResult, okResult } from "@/test/api-error-fixture";
import { renderWithClient } from "@/test/test-utils";
import { vacantePublicada } from "@/test/vacante-fixture";

vi.mock("@/services/vacantes.service", () => ({ vacantes_service: { list: vi.fn() } }));

import { vacantes_service } from "@/services/vacantes.service";
import { VacantesView } from "./vacantes-view";

const RAMA_ID = "99999999-9999-4999-8999-999999999999";
const FRONTEND = vacantePublicada();
const BACKEND = vacantePublicada({
  id: "22222222-2222-4222-8222-222222222222",
  titulo: "Backend Engineer",
  empresa: "Acme",
  tecnologiasRequeridas: ["Go"],
  modalidad: "Híbrido",
  seniority: "Semi Senior",
  ramaPropiaId: RAMA_ID,
});

const listado = (...items: VacantesPublicadas["items"]) => okResult({ items });
const card = async (titulo: string) => within(await screen.findByRole("article", { name: titulo }));

describe("VacantesView", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(vacantes_service.list).mockResolvedValue(listado(FRONTEND, BACKEND));
  });

  it("shows a card per published vacancy, linking to it, and counts them", async () => {
    renderWithClient(<VacantesView />);

    const frontend = await card("Senior Frontend Engineer");
    expect(frontend.getByRole("link", { name: "Senior Frontend Engineer" })).toHaveAttribute("href", `/vacantes/${FRONTEND.id}`);
    expect(frontend.getByText("Globant · Remoto · Senior")).toBeInTheDocument();
    expect(frontend.getByText("React")).toBeInTheDocument();
    expect(frontend.getByText("TypeScript")).toBeInTheDocument();
    expect(frontend.getByText("Publicada por Martín Suárez")).toBeInTheDocument();
    expect(frontend.getByText("Vence el 30 oct 2099")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("2 resultados");
    expect(vacantes_service.list).toHaveBeenCalledWith({ tecnologias: [] }, expect.any(AbortSignal));
  });

  it("says which vacancy was already applied to and links to that branch", async () => {
    renderWithClient(<VacantesView />);

    expect((await card("Backend Engineer")).getByRole("link", { name: "Ya te postulaste" })).toHaveAttribute("href", `/branches/${RAMA_ID}`);
    expect((await card("Senior Frontend Engineer")).queryByText("Ya te postulaste")).not.toBeInTheDocument();
  });

  it("asks the service with every chosen filter", async () => {
    const user = userEvent.setup();
    renderWithClient(<VacantesView />);

    await user.type(screen.getByLabelText("Tecnologías", { selector: "input" }), "react{Enter}");
    expect(vacantes_service.list).toHaveBeenLastCalledWith({ tecnologias: ["React"] }, expect.any(AbortSignal));

    await user.selectOptions(screen.getByLabelText("Modalidad"), "Remoto");
    await user.selectOptions(screen.getByLabelText("Seniority"), "Senior");

    expect(vacantes_service.list).toHaveBeenLastCalledWith({ tecnologias: ["React"], modalidad: "Remoto", seniority: "Senior" }, expect.any(AbortSignal));
  });

  it("says there are no published vacancies when there is nothing to filter out", async () => {
    vi.mocked(vacantes_service.list).mockResolvedValue(listado());
    renderWithClient(<VacantesView />);

    expect(await screen.findByText("Todavía no hay vacantes publicadas")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Limpiar filtros" })).not.toBeInTheDocument();
  });

  it("says no vacancy matches the filters, and lists everything again once they are cleared", async () => {
    const user = userEvent.setup();
    vi.mocked(vacantes_service.list).mockImplementation(async ({ tecnologias, modalidad }) => (tecnologias.length > 0 || modalidad ? listado() : listado(FRONTEND)));
    renderWithClient(<VacantesView />);
    await card("Senior Frontend Engineer");

    await user.type(screen.getByLabelText("Tecnologías", { selector: "input" }), "go{Enter}");
    await user.selectOptions(screen.getByLabelText("Modalidad"), "Presencial");
    expect(await screen.findByText("Ninguna vacante coincide con estos filtros")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Limpiar filtros" }));

    expect(await card("Senior Frontend Engineer")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Quitar Go" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Modalidad")).toHaveValue("");
  });

  it("shows the API's message when the list cannot be read", async () => {
    vi.mocked(vacantes_service.list).mockResolvedValue(errorResult(500, {}));
    renderWithClient(<VacantesView />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Error del servidor. Volvé a intentarlo más tarde.");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
