import type { VacanteEstado } from "@repo/models";
import { describe, expect, it } from "vitest";
import { makeVacante } from "../../../../test/setup/publicaciones-doubles";
import { FechaVencimientoInvalidaError, TransicionVacanteInvalidaError, VacanteIncompletaError } from "./errors/publicaciones.errors";
import { Vacante } from "./vacante";

const HOY = "2026-12-21";
const AHORA = new Date("2026-12-21T15:00:00Z");
const ESTADOS: VacanteEstado[] = ["Borrador", "Publicada", "Pausada", "Vencida", "Cerrada"];

const ACCIONES: Record<string, { ejecutar: (vacante: Vacante) => void; desde: VacanteEstado[]; hacia: VacanteEstado }> = {
  publicar: { ejecutar: (vacante) => vacante.publicar(HOY, AHORA), desde: ["Borrador"], hacia: "Publicada" },
  pausar: { ejecutar: (vacante) => vacante.pausar(), desde: ["Publicada"], hacia: "Pausada" },
  reanudar: { ejecutar: (vacante) => vacante.reanudar(), desde: ["Pausada"], hacia: "Publicada" },
  renovar: { ejecutar: (vacante) => vacante.renovar("2027-02-01", HOY), desde: ["Vencida"], hacia: "Publicada" },
  cerrar: { ejecutar: (vacante) => vacante.cerrar(AHORA), desde: ["Publicada", "Pausada", "Vencida"], hacia: "Cerrada" },
  descartar: { ejecutar: (vacante) => vacante.descartarBorrador(), desde: ["Borrador"], hacia: "Borrador" },
};

describe("Vacante", () => {
  for (const [nombre, { ejecutar, desde, hacia }] of Object.entries(ACCIONES)) {
    it.each(ESTADOS)(`${nombre} from %s follows the state machine`, (estado) => {
      const vacante = makeVacante({ estado, fechaVencimiento: "2027-01-15" }, HOY);

      if (desde.includes(estado)) {
        ejecutar(vacante);
        expect(vacante.estado).toBe(hacia);
      } else {
        expect(() => ejecutar(vacante)).toThrow(TransicionVacanteInvalidaError);
        expect(vacante.estado).toBe(estado);
      }
    });
  }

  it.each(["Publicada", "Pausada"] as const)("a %s vacancy past its date reads as Vencida, and remembers what its row holds", (estado) => {
    const vacante = makeVacante({ estado, fechaVencimiento: "2026-12-20" }, HOY);

    expect(vacante.estado).toBe("Vencida");
    expect(vacante.estadoPersistido).toBe(estado);
    expect(vacante.admiteRamas()).toBe(false);
  });

  it("still admits applications on its expiry date", () => {
    expect(makeVacante({ estado: "Publicada", fechaVencimiento: HOY }, HOY).admiteRamas()).toBe(true);
  });

  it.each(["Borrador", "Pausada", "Vencida", "Cerrada"] as const)("admits no application while %s", (estado) => {
    expect(makeVacante({ estado }, HOY).admiteRamas()).toBe(false);
  });

  it("names what a draft is missing to be published", () => {
    const vacante = Vacante.borrador("recruiter-1", {
      titulo: "Backend",
      empresa: null,
      descripcion: "",
      tecnologias: [],
      modalidad: null,
      seniority: null,
      fechaVencimiento: null,
    });

    expect(() => vacante.publicar(HOY, AHORA)).toThrow(VacanteIncompletaError);
    expect(vacante.estado).toBe("Borrador");
  });

  it("needs an expiry date after today, to publish and to renew", () => {
    expect(() => makeVacante({ estado: "Borrador", fechaVencimiento: HOY }, HOY).publicar(HOY, AHORA)).toThrow(FechaVencimientoInvalidaError);
    expect(() => makeVacante({ estado: "Vencida" }, HOY).renovar(HOY, HOY)).toThrow(FechaVencimientoInvalidaError);
  });

  it("keeps the first publication date when renewed", () => {
    const fechaPublicacion = new Date("2026-11-01T12:00:00Z");
    const vacante = makeVacante({ estado: "Vencida", fechaPublicacion }, HOY);

    vacante.renovar("2027-02-01", HOY);

    expect(vacante.datos.fechaPublicacion).toEqual(fechaPublicacion);
  });

  it.each(["Publicada", "Pausada", "Vencida", "Cerrada"] as const)("cannot be edited while %s", (estado) => {
    const vacante = makeVacante({ estado }, HOY);

    expect(() => vacante.editar({ ...vacante.datos, titulo: "Otro" })).toThrow(TransicionVacanteInvalidaError);
  });

  it("forgets the company id when an edit renames the company", () => {
    const vacante = makeVacante({ estado: "Borrador", empresa: "Acme", empresaId: "e1" }, HOY);

    vacante.editar({ ...vacante.datos, titulo: "Otro" });
    expect(vacante.datos.empresaId).toBe("e1");

    vacante.editar({ ...vacante.datos, empresa: "Globex" });
    expect(vacante.datos.empresaId).toBeNull();
  });
});
