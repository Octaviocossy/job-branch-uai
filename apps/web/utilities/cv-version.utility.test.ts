import { describe, expect, it } from "vitest";
import { cvVersion } from "@/test/cv-version-fixture";
import { esUtilizable, perfilInicial } from "./cv-version.utility";

describe("esUtilizable", () => {
  it("accepts only a version with a file that is not archived", () => {
    expect(esUtilizable({ estado: "disponible" })).toBe(true);
    expect(esUtilizable({ estado: "seleccionado_salida" })).toBe(true);
    expect(esUtilizable({ estado: "borrador" })).toBe(false);
    expect(esUtilizable({ estado: "archivado" })).toBe(false);
  });
});

describe("perfilInicial", () => {
  const BORRADOR = cvVersion({ name: "draft", estado: "borrador" });
  const DISPONIBLE = cvVersion({ name: "v1.0" });
  const PRINCIPAL = cvVersion({ name: "v2.0", esPerfilSalida: true, estado: "seleccionado_salida" });

  it("picks the Output Profile wherever it is in the list", () => {
    expect(perfilInicial([BORRADOR, DISPONIBLE, PRINCIPAL])).toBe(PRINCIPAL);
  });

  it("falls back to the first usable version", () => {
    expect(perfilInicial([BORRADOR, DISPONIBLE])).toBe(DISPONIBLE);
  });

  it("picks none when no version is usable", () => {
    expect(perfilInicial([BORRADOR])).toBeUndefined();
  });
});
