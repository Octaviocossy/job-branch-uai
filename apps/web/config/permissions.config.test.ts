import { describe, expect, it } from "vitest";
import { codigoParaRuta, primeraRutaPermitida, puedeAbrir } from "./permissions.config";

const ADMINISTRADOR_CODES = ["auth.me", "auth.logout", "security.viewMatrix", "security.viewCatalog", "security.listGroups", "usuario.list", "branch.listAll"];
const POSTULANTE_CODES = ["auth.me", "auth.logout", "branch.list", "branch.view", "analytics.overview", "followup.list", "cv.list"];

describe("codigoParaRuta", () => {
  it("returns the code of an exact route", () => {
    expect(codigoParaRuta("/")).toBe("branch.list");
    expect(codigoParaRuta("/branches")).toBe("branch.list");
    expect(codigoParaRuta("/admin/permisos")).toBe("security.listGroups");
    expect(codigoParaRuta("/admin/ramas")).toBe("branch.listAll");
    expect(codigoParaRuta("/admin/auditoria")).toBe("auditReport.viewBranches");
    expect(codigoParaRuta("/configuracion/datos")).toBe("persona.viewOwn");
  });

  it("matches a dynamic segment against any single segment", () => {
    expect(codigoParaRuta("/branches/abc")).toBe("branch.view");
  });

  it("tells a literal segment from a dynamic one", () => {
    expect(codigoParaRuta("/publicaciones/nueva")).toBe("vacante.create");
    expect(codigoParaRuta("/publicaciones/abc/editar")).toBe("vacante.update");
    expect(codigoParaRuta("/vacantes/abc")).toBe("vacante.view");
    expect(codigoParaRuta("/plantillas")).toBe("plantilla.list");
    expect(codigoParaRuta("/plantillas/nueva")).toBe("plantilla.create");
    expect(codigoParaRuta("/plantillas/abc")).toBe("plantilla.view");
    expect(codigoParaRuta("/evaluaciones")).toBe("evaluacion.list");
    expect(codigoParaRuta("/evaluaciones/abc")).toBe("evaluacion.view");
    expect(codigoParaRuta("/evaluaciones/abc/rendir")).toBe("evaluacion.viewAttempt");
    expect(codigoParaRuta("/evaluaciones/abc/correccion")).toBe("evaluacion.viewCorrection");
    expect(codigoParaRuta("/evaluaciones/abc/resultado")).toBe("evaluacion.viewResult");
  });

  it("does not let a dynamic segment span several segments", () => {
    expect(codigoParaRuta("/branches/abc/extra")).toBeUndefined();
  });

  it("returns undefined for a route outside the map", () => {
    expect(codigoParaRuta("/signin")).toBeUndefined();
    expect(codigoParaRuta("/admin")).toBeUndefined();
  });
});

describe("puedeAbrir", () => {
  it("opens a route only with its codigoAccion, and an unmapped one for nobody", () => {
    const permisos = new Set(["branch.list"]);

    expect(puedeAbrir("/branches", permisos)).toBe(true);
    expect(puedeAbrir("/admin/permisos", permisos)).toBe(false);
    expect(puedeAbrir("/no-existe", permisos)).toBe(false);
  });
});

describe("primeraRutaPermitida", () => {
  it("lands an Administrador on the permissions screen", () => {
    expect(primeraRutaPermitida(new Set(ADMINISTRADOR_CODES))).toBe("/admin/permisos");
  });

  it("lands a Postulante on the dashboard", () => {
    expect(primeraRutaPermitida(new Set(POSTULANTE_CODES))).toBe("/");
  });

  it("returns undefined when no nav route is allowed", () => {
    expect(primeraRutaPermitida(new Set(["auth.me"]))).toBeUndefined();
  });
});
