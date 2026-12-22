import { TECNOLOGIAS } from "@repo/models";
import { describe, expect, it } from "vitest";
import { makeSuscripcion } from "../../../../test/setup/publicaciones-doubles";
import { LimiteSuscripcionesError, SuscripcionDuplicadaError } from "./errors/publicaciones.errors";
import { Suscripcion } from "./suscripcion";

const cincoActivas = () => TECNOLOGIAS.slice(0, 5).map((tecnologia, i) => makeSuscripcion({ id: `s${i}`, tecnologias: [tecnologia] }));
const criterios = { tecnologias: ["Go" as const], modalidad: null, seniority: null };

describe("Suscripcion.coincidirCon", () => {
  const vacante = { tecnologias: ["React", "Node.js"], modalidad: "Remoto", seniority: "Senior" } as const;
  const con = (overrides: Parameters<typeof makeSuscripcion>[0]) => makeSuscripcion(overrides).coincidirCon({ ...vacante, tecnologias: [...vacante.tecnologias] });

  it("needs one technology in common, not all of them", () => {
    expect(con({ tecnologias: ["Go", "React"] })).toBe(true);
    expect(con({ tecnologias: ["Go"] })).toBe(false);
  });

  it("filters by modalidad and seniority only when the alert sets them", () => {
    expect(con({ tecnologias: ["React"], modalidad: "Remoto", seniority: "Senior" })).toBe(true);
    expect(con({ tecnologias: ["React"], modalidad: "Presencial" })).toBe(false);
    expect(con({ tecnologias: ["React"], seniority: "Junior" })).toBe(false);
  });
});

describe("Suscripcion.crear", () => {
  it("starts active", () => {
    expect(Suscripcion.crear("u1", criterios, []).estado).toBe("Activa");
  });

  it("rejects a sixth active alert", () => {
    expect(() => Suscripcion.crear("u1", criterios, cincoActivas())).toThrow(LimiteSuscripcionesError);
  });

  it("does not count paused alerts toward the limit", () => {
    const [primera, ...resto] = cincoActivas();
    primera?.pausar();

    expect(Suscripcion.crear("u1", criterios, [...(primera ? [primera] : []), ...resto]).estado).toBe("Activa");
  });

  it("rejects the criteria of an existing alert, also a paused one, and says which", () => {
    const existente = makeSuscripcion({ id: "existente", tecnologias: ["Go"], estado: "Pausada" });

    expect(() => Suscripcion.crear("u1", criterios, [existente])).toThrow(expect.objectContaining({ detalle: { suscripcionId: "existente" } }));
  });
});

describe("Suscripcion.editar", () => {
  it("accepts its own unchanged criteria", () => {
    const suscripcion = makeSuscripcion({ tecnologias: ["Go"] });

    expect(() => suscripcion.editar(criterios, [suscripcion])).not.toThrow();
  });

  it("rejects the criteria of another alert and stays as it was", () => {
    const suscripcion = makeSuscripcion({ id: "a", tecnologias: ["React"] });
    const otra = makeSuscripcion({ id: "b", tecnologias: ["Go"] });

    expect(() => suscripcion.editar(criterios, [suscripcion, otra])).toThrow(SuscripcionDuplicadaError);
    expect(suscripcion.datos.tecnologias).toEqual(["React"]);
  });
});

describe("Suscripcion.activar", () => {
  it("is blocked while five others are active", () => {
    const pausada = makeSuscripcion({ id: "pausada", estado: "Pausada", tecnologias: ["Go"] });

    expect(() => pausada.activar([...cincoActivas(), pausada])).toThrow(LimiteSuscripcionesError);
    expect(pausada.estado).toBe("Pausada");
  });
});
