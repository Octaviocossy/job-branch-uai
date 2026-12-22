import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { okResult } from "@/test/api-error-fixture";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { plantillaResumen } from "@/test/plantilla-fixture";
import { RECRUITER_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { setAuthToken } from "@/utilities/auth-token.utility";

vi.mock("@/services/auth.service", () => ({ auth_service: { me: vi.fn() } }));
vi.mock("@/services/plantillas.service", () => ({ plantillas_service: { list: vi.fn() } }));

import { auth_service } from "@/services/auth.service";
import { plantillas_service } from "@/services/plantillas.service";
import { BancoTestsView } from "./banco-tests-view";

const ARCHIVADA = plantillaResumen({ id: "22222222-2222-4222-8222-222222222222", titulo: "Angular básico", estado: "Archivada", tecnologias: ["Angular"] });
const BORRADOR = plantillaResumen({
  id: "33333333-3333-4333-8333-333333333333",
  titulo: "Go concurrente",
  estado: "Borrador",
  tecnologias: ["Go"],
  cantidadPreguntas: 1,
});
const SQL = plantillaResumen({ id: "44444444-4444-4444-8444-444444444444", titulo: "SQL y modelado", tecnologias: ["PostgreSQL"] });
const REACT = plantillaResumen({ version: "1.2", evaluaciones: 3 });

const titulos = () =>
  within(screen.getByRole("list", { name: "Plantillas" }))
    .getAllByRole("link")
    .map((link) => link.textContent);
const contador = (label: string) => screen.getByText(label).nextElementSibling?.textContent;

describe("BancoTestsView", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.resetAllMocks();
    setAuthToken("test-token");
    vi.mocked(auth_service.me).mockResolvedValue(okResult(sessionWith(RECRUITER_CODES)));
    vi.mocked(plantillas_service.list).mockResolvedValue(okResult([ARCHIVADA, BORRADOR, SQL, REACT]));
  });

  it("counts the templates and lists them by state, then title", async () => {
    renderWithClient(<BancoTestsView />);

    expect(await screen.findByRole("link", { name: "Nueva plantilla" })).toHaveAttribute("href", "/plantillas/nueva");
    expect(contador("Plantillas activas")).toBe("2");
    expect(contador("En borrador")).toBe("1");
    // React, TypeScript and PostgreSQL: only the active ones cover a technology.
    expect(contador("Tecnologías cubiertas")).toBe("3");
    expect(contador("Evaluaciones generadas")).toBe("3");
    expect(titulos()).toEqual(["React avanzado", "SQL y modelado", "Go concurrente", "Angular básico"]);

    const [react] = within(screen.getByRole("list", { name: "Plantillas" })).getAllByRole("listitem");
    expect(react).toHaveTextContent("2 preguntas · 45 min · corte 12");
    expect(react).toHaveTextContent("v1.2");
    expect(react).toHaveTextContent("Activa");
  });

  it("filters by technology", async () => {
    const user = userEvent.setup();
    renderWithClient(<BancoTestsView />);

    await user.selectOptions(await screen.findByLabelText("Tecnología"), "Go");
    expect(titulos()).toEqual(["Go concurrente"]);

    await user.selectOptions(screen.getByLabelText("Tecnología"), "Todas");
    expect(titulos()).toHaveLength(4);
  });

  it("says the bank is empty", async () => {
    vi.mocked(plantillas_service.list).mockResolvedValue(okResult([]));
    renderWithClient(<BancoTestsView />);

    expect(await screen.findByText("Todavía no hay ninguna plantilla")).toBeInTheDocument();
  });
});
