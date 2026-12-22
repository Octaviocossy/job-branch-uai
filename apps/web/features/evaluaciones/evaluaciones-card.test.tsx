import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePermissions } from "@/hooks/use-permissions";
import type { Application } from "@/models";
import { okResult } from "@/test/api-error-fixture";
import { application, RECLUTADORA } from "@/test/application-fixture";
import { evaluacion } from "@/test/evaluacion-fixture";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { RECRUITER_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { setAuthToken } from "@/utilities/auth-token.utility";

vi.mock("@/services/auth.service", () => ({ auth_service: { me: vi.fn() } }));
vi.mock("@/services/evaluaciones.service", () => ({ evaluaciones_service: { list: vi.fn(), plantillas: vi.fn(), asignar: vi.fn() } }));

import { auth_service } from "@/services/auth.service";
import { evaluaciones_service } from "@/services/evaluaciones.service";
import { EvaluacionesCard } from "./evaluaciones-card";

/** An open published branch, read by its responsible Recruiter. */
const A_CARGO = application({ responsable: RECLUTADORA, puedeGestionar: true });
const ASIGNAR = { name: "Asignar evaluación técnica" };
const SIN_EVALUACIONES = "Esta rama no tiene evaluaciones.";

/** Appears once the permissions are known, so a missing button is not just one still to come. */
function SesionCargada() {
  return usePermissions().isLoaded ? <span>sesión cargada</span> : null;
}

async function show(app: Application, codes = RECRUITER_CODES) {
  vi.mocked(auth_service.me).mockResolvedValue(okResult(sessionWith(codes)));
  renderWithClient(
    <>
      <EvaluacionesCard app={app} />
      <SesionCargada />
    </>,
  );
  await screen.findByText("sesión cargada");
}

describe("EvaluacionesCard", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.resetAllMocks();
    setAuthToken("test-token");
    vi.mocked(evaluaciones_service.list).mockResolvedValue(okResult([]));
    vi.mocked(evaluaciones_service.plantillas).mockResolvedValue(okResult([]));
  });

  it("lists the evaluations of the branch", async () => {
    const asignada = evaluacion();
    vi.mocked(evaluaciones_service.list).mockResolvedValue(okResult([asignada]));
    await show(A_CARGO);

    expect(await screen.findByRole("link", { name: "React avanzado v1.0" })).toHaveAttribute("href", `/evaluaciones/${asignada.id}`);
    expect(screen.getByText("Asignada")).toBeInTheDocument();
    expect(evaluaciones_service.list).toHaveBeenCalledWith(A_CARGO.id, expect.anything());
  });

  it("offers the responsible Recruiter of an open branch to assign a test", async () => {
    const user = userEvent.setup();
    await show(A_CARGO);

    await user.click(screen.getByRole("button", ASIGNAR));

    expect(screen.getByRole("dialog", ASIGNAR)).toBeInTheDocument();
  });

  it.each([
    ["on an external branch", application(), RECRUITER_CODES],
    ["to whoever does not manage the branch", { ...A_CARGO, puedeGestionar: false }, RECRUITER_CODES],
    ["on an archived branch", { ...A_CARGO, archived: true }, RECRUITER_CODES],
    ["on a branch that reached an offer", { ...A_CARGO, status: "Oferta" as const }, RECRUITER_CODES],
    ["on a rejected branch", { ...A_CARGO, status: "Rechazado" as const }, RECRUITER_CODES],
    ["without the permission to assign", A_CARGO, RECRUITER_CODES.filter((code) => code !== "evaluacion.assign")],
    ["without the permission to list the templates", A_CARGO, RECRUITER_CODES.filter((code) => code !== "evaluacion.listPlantillas")],
  ])("offers no test %s", async (_caso, app, codes) => {
    await show(app, codes);

    expect(await screen.findByText(SIN_EVALUACIONES)).toBeInTheDocument();
    expect(screen.queryByRole("button", ASIGNAR)).not.toBeInTheDocument();
  });
});
