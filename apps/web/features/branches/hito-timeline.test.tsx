import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HitoTimeline } from "@/features/branches/hito-timeline";
import type { Hito } from "@/models";

const HITO: Hito = {
  id: "h1",
  ramaId: "b1111111-1111-4111-8111-111111111111",
  tipo: "Candidato Rechazado",
  date: "2024-05-02",
  status: "Rechazado",
  // Built in local time, so the text below does not depend on the zone the test runs in.
  registradoEn: new Date(2024, 4, 3, 15, 5).toISOString(),
  emisor: { usuarioId: "8c1f1f0e-8f3a-4d1e-9c55-3d2a9a7e2b10", nombre: "Grace Hopper" },
  observaciones: "Buscamos más experiencia en Java.",
  tieneFeedback: false,
};

describe("HitoTimeline", () => {
  it("shows each Hito's type, execution date, issuer and server time", () => {
    render(<HitoTimeline timeline={[HITO]} />);

    expect(screen.getByText("Candidato Rechazado")).toBeInTheDocument();
    expect(screen.getByText("2 may")).toBeInTheDocument();
    expect(screen.getByText("Registrado por Grace Hopper · 3 may 2024, 15:05")).toBeInTheDocument();
    expect(screen.getByText("Buscamos más experiencia en Java.")).toBeInTheDocument();
  });

  it("puts under each Hito what the caller may do with it", () => {
    render(<HitoTimeline timeline={[HITO, { ...HITO, id: "h2", tipo: "RRHH" }]} renderActions={(hito) => <button type="button">Acción de {hito.tipo}</button>} />);

    expect(screen.getAllByRole("button").map((boton) => boton.textContent)).toEqual(["Acción de Candidato Rechazado", "Acción de RRHH"]);
  });

  it("shows the issuer and no text when there is none", () => {
    render(<HitoTimeline timeline={[{ ...HITO, emisor: { usuarioId: null, nombre: "SYSTEM" }, observaciones: undefined }]} />);

    expect(screen.getByText("Registrado por SYSTEM · 3 may 2024, 15:05")).toBeInTheDocument();
    expect(screen.queryByText("Buscamos más experiencia en Java.")).not.toBeInTheDocument();
  });
});
