import { cvVersionEstadoSchema } from "@repo/models";
import { describe, expect, it } from "vitest";
import { makeVacante } from "../../../../test/setup/publicaciones-doubles";
import { CvNoDisponibleError, PostulacionDuplicadaError, VacanteNoAdmiteRamasError } from "./errors/postulacion.errors";
import { type ContextoPostulacion, esCvUtilizable, validarPostulacion } from "./postulacion";

const valido: ContextoPostulacion = { vacante: makeVacante(), ramaVigenteId: null, estadoCv: "disponible" };

describe("validarPostulacion", () => {
  it("accepts a published vacancy with the Postulante's own CV", () => {
    expect(() => validarPostulacion(valido)).not.toThrow();
  });

  it.each(["Borrador", "Pausada", "Vencida", "Cerrada"] as const)("rejects a vacancy that is %s", (estado) => {
    expect(() => validarPostulacion({ ...valido, vacante: makeVacante({ estado }) })).toThrow(VacanteNoAdmiteRamasError);
  });

  it("rejects a second application, naming the first", () => {
    expect(() => validarPostulacion({ ...valido, ramaVigenteId: "rama-1" })).toThrow(expect.objectContaining({ detalle: { ramaId: "rama-1" } }));
    expect(() => validarPostulacion({ ...valido, ramaVigenteId: "rama-1" })).toThrow(PostulacionDuplicadaError);
  });

  it.each([null, "borrador", "archivado"] as const)("rejects a CV whose estado is %s", (estadoCv) => {
    expect(() => validarPostulacion({ ...valido, estadoCv })).toThrow(CvNoDisponibleError);
    expect(() => validarPostulacion({ ...valido, estadoCv })).toThrow(expect.objectContaining({ codigo: "CV_NO_DISPONIBLE" }));
  });
});

describe("esCvUtilizable", () => {
  it.each(
    cvVersionEstadoSchema.options.map((estado) => [estado, estado === "disponible" || estado === "seleccionado_salida"] as const),
  )("answers for a %s CV: %s", (estado, utilizable) => {
    expect(esCvUtilizable(estado)).toBe(utilizable);
  });
});
