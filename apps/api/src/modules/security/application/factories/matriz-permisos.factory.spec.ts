import { describe, expect, it, vi } from "vitest";
import { makeComponenteRepository } from "../../../../../test/setup/doubles";
import { ACCIONES, GRUPOS, type GrupoDefinicion } from "../../domain/catalogo-matriz";
import { ContextoSeguridad } from "../../domain/contexto-seguridad";
import { GrupoPermisos } from "../../domain/grupo-permisos";
import { AdministradorMatrizFactory, crearFactories, type MatrizPermisosFactory, PostulanteMatrizFactory, RecruiterMatrizFactory } from "./matriz-permisos.factory";

const CODIGOS = ACCIONES.map((accion) => accion.codigoAccion);

const conPrefijo = (...prefijos: string[]) => CODIGOS.filter((codigo) => prefijos.some((prefijo) => codigo.startsWith(prefijo)));

/** The `branch.*` codes of the Administrador, who is party to no branch: neither party of one holds them. */
const RAMAS_DEL_ADMINISTRADOR = ["branch.listAll", "branch.reassign", "branch.reactivate"];

/** The `evaluacion.*` codes only a Postulante holds: taking a test. */
const RENDICION = ["evaluacion.start", "evaluacion.viewAttempt", "evaluacion.answer", "evaluacion.submit"];

/** The `branch.*` codes only a Recruiter holds: a Postulante opens their CV from their own versions. */
const RAMAS_DEL_RECRUITER = ["branch.viewCv"];

/** The ContextoSeguridad of a Persona holding the factory's default roots, wrapped like `ResolverPermisosUseCase` does. */
function contextoDe(factory: MatrizPermisosFactory): ContextoSeguridad {
  const raices = new GrupoPermisos("persona:test", "Raíces de la Persona");

  for (const raiz of factory.crear()) {
    raices.agregar(raiz);
  }

  return new ContextoSeguridad(raices);
}

function accionesDe(factory: MatrizPermisosFactory): string[] {
  return contextoDe(factory).listarAcciones().sort();
}

// The nine codes the Postulante could use before the persisted matrix: it must keep every one.
const POSTULANTE_ACCIONES_PREVIAS = [
  "auth.me",
  "security.viewMatrix",
  "branch.create",
  "branch.clone",
  "branch.archive",
  "cv.create",
  "cv.upload",
  "cv.setOutput",
  "followup.resolve",
];

describe("PostulanteMatrizFactory", () => {
  const factory = new PostulanteMatrizFactory(makeComponenteRepository());

  it("keeps the 9 codes the Postulante had before the persisted matrix", () => {
    const acciones = accionesDe(factory);

    for (const codigo of POSTULANTE_ACCIONES_PREVIAS) {
      expect(acciones, codigo).toContain(codigo);
    }
  });

  it("holds every branch.* code but the Administrador's and the Recruiter's, every chat.*, cv.*, followup.*, suscripcion.*, notificacion.* and preferencia.* one, plus analytics, the account, and listing, viewing and applying to a vacancy", () => {
    const esperadas = conPrefijo(
      "auth.",
      "security.viewMatrix",
      "branch.",
      "chat.",
      "audit.",
      "cv.",
      "followup.",
      "analytics.",
      "vacante.view",
      "vacante.apply",
      // Reading them and their result; assigning a test is the Recruiter's.
      "evaluacion.view",
      // Taking one.
      "evaluacion.start",
      "evaluacion.answer",
      "evaluacion.submit",
      "suscripcion.",
      "notificacion.",
      "preferencia.",
    );

    // The exact codes: as prefixes they would also take the Recruiter's `vacante.listOwn`, `evaluacion.listPlantillas`
    // and `evaluacion.viewCorrection`.
    const ajenas = [...RAMAS_DEL_ADMINISTRADOR, ...RAMAS_DEL_RECRUITER, "evaluacion.viewCorrection"];

    expect(accionesDe(factory)).toEqual([...esperadas.filter((codigo) => !ajenas.includes(codigo)), "vacante.list", "evaluacion.list"].sort());
  });

  it("holds no matrix-administration or usuario.* code", () => {
    const acciones = accionesDe(factory);

    expect(acciones.filter((codigo) => codigo.startsWith("usuario."))).toEqual([]);
    expect(acciones.filter((codigo) => codigo.startsWith("security.") && codigo !== "security.viewMatrix")).toEqual([]);
  });

  it("is scoped by role: it cannot do what only an Administrador can (BR-4)", () => {
    const contexto = contextoDe(factory);

    expect(contexto.tienePermiso("branch.create")).toBe(true);
    expect(contexto.tienePermiso("security.createGroup")).toBe(false);
  });

  it("has the ten default roots, in a stable order", () => {
    expect(factory.raicesPorDefecto()).toEqual(
      [
        GRUPOS.CUENTA,
        GRUPOS.PERFILES,
        GRUPOS.ANALITICA,
        GRUPOS.PIPELINE,
        GRUPOS.SEGUIMIENTO,
        GRUPOS.CONSULTA_VACANTES,
        GRUPOS.POSTULACION,
        GRUPOS.ALERTAS,
        GRUPOS.NOTIFICACIONES,
        GRUPOS.RENDICION,
      ].map((grupo) => grupo.id),
    );
  });
});

describe("RecruiterMatrizFactory", () => {
  const factory = new RecruiterMatrizFactory(makeComponenteRepository());

  it("holds every branch.* code but the Administrador's, every chat.*, followup.*, notificacion.*, preferencia.*, persona.*, postulante.*, plantilla.* and vacante.* one but listing and applying, plus analytics and the account", () => {
    const esperadas = conPrefijo(
      "auth.",
      "security.viewMatrix",
      "branch.",
      "chat.",
      "audit.",
      "followup.",
      "analytics.",
      "vacante.",
      "persona.",
      "postulante.",
      "notificacion.",
      "preferencia.",
      "plantilla.",
      "evaluacion.",
    );
    // Taking a test is the Postulante's.
    const ajenas = [...RAMAS_DEL_ADMINISTRADOR, ...RENDICION, "vacante.list", "vacante.apply"];

    expect(accionesDe(factory)).toEqual(esperadas.filter((codigo) => !ajenas.includes(codigo)).sort());
  });

  it("holds no suscripcion.* code: alerts belong to the Postulante", () => {
    expect(accionesDe(factory).filter((codigo) => codigo.startsWith("suscripcion."))).toEqual([]);
  });

  it("holds no cv.* code", () => {
    expect(accionesDe(factory).filter((codigo) => codigo.startsWith("cv."))).toEqual([]);
  });

  it("holds no matrix-administration or usuario.* code", () => {
    const acciones = accionesDe(factory);

    expect(acciones.filter((codigo) => codigo.startsWith("usuario."))).toEqual([]);
    expect(acciones.filter((codigo) => codigo.startsWith("security.") && codigo !== "security.viewMatrix")).toEqual([]);
  });
});

describe("AdministradorMatrizFactory", () => {
  const factory = new AdministradorMatrizFactory(makeComponenteRepository());

  it("holds auth.*, security.*, usuario.*, backup.*, audit.* and auditReport.*, plus listing, reassigning and reactivating branches and listing Recruiters", () => {
    const esperadas = [...conPrefijo("auth.", "security.", "usuario.", "backup.", "audit.", "auditReport."), ...RAMAS_DEL_ADMINISTRADOR, "recruiter.list"];

    expect(accionesDe(factory)).toEqual(esperadas.sort());
  });

  it("holds no other branch.* code, and no chat.*, cv.*, followup.* or analytics.* one", () => {
    const ajenas = accionesDe(factory).filter((codigo) => /^(branch|chat|cv|followup|analytics)\./.test(codigo) && !RAMAS_DEL_ADMINISTRADOR.includes(codigo));

    expect(ajenas).toEqual([]);
  });
});

describe("plantilla.*", () => {
  it("is held by the Recruiter alone: the bank of tests is theirs (CU-21)", () => {
    const factories = Object.values(crearFactories(makeComponenteRepository()));
    const conPlantillas = factories.filter((factory) => accionesDe(factory).some((codigo) => codigo.startsWith("plantilla.")));

    expect(conPlantillas.map((factory) => factory.tipo)).toEqual(["recruiter"]);
  });
});

describe("backup.*", () => {
  it("is held by the Administrador alone: a restore replaces every table", () => {
    const factories = Object.values(crearFactories(makeComponenteRepository()));
    const conRespaldos = factories.filter((factory) => accionesDe(factory).some((codigo) => codigo.startsWith("backup.")));

    expect(conRespaldos.map((factory) => factory.tipo)).toEqual(["administrador"]);
  });
});

describe("MatrizPermisosFactory", () => {
  it("crearFactories builds one factory per role, each reporting its own tipo", () => {
    const factories = crearFactories(makeComponenteRepository());

    expect(factories.postulante).toBeInstanceOf(PostulanteMatrizFactory);
    expect(factories.recruiter).toBeInstanceOf(RecruiterMatrizFactory);
    expect(factories.administrador).toBeInstanceOf(AdministradorMatrizFactory);
    expect(Object.entries(factories).map(([clave, factory]) => [clave, factory.tipo])).toEqual([
      ["postulante", "postulante"],
      ["recruiter", "recruiter"],
      ["administrador", "administrador"],
    ]);
  });

  it("reaches every default group through at least one factory's roots", () => {
    const factories = Object.values(crearFactories(makeComponenteRepository()));
    const grupos: GrupoDefinicion[] = Object.values(GRUPOS);
    const raices = new Set(factories.flatMap((factory) => factory.raicesPorDefecto()));
    const alcanzado = (grupo: GrupoDefinicion): boolean => raices.has(grupo.id) || grupos.some((padre) => padre.id === grupo.padreId && alcanzado(padre));

    for (const grupo of grupos) {
      expect(alcanzado(grupo), grupo.nombre).toBe(true);
    }
  });

  it("reaches every Accion through at least one factory", () => {
    const factories = Object.values(crearFactories(makeComponenteRepository()));
    const alcanzadas = new Set(factories.flatMap(accionesDe));

    expect([...alcanzadas].sort()).toEqual([...CODIGOS].sort());
  });

  it("otorgarRaices hands the Persona the role's default root ids", async () => {
    const repository = makeComponenteRepository();
    const factory = new RecruiterMatrizFactory(repository);

    await factory.otorgarRaices("persona-1");

    expect(repository.asignarRaices).toHaveBeenCalledWith("persona-1", factory.raicesPorDefecto());
  });

  it("sembrar seeds the role's root groups together with every descendant group", async () => {
    const repository = makeComponenteRepository();

    await new PostulanteMatrizFactory(repository).sembrar();

    const grupos = vi.mocked(repository.asegurarGrupos).mock.calls[0]?.[0] ?? [];
    expect(grupos.map((grupo) => grupo.id).sort()).toEqual(
      [
        GRUPOS.CUENTA,
        GRUPOS.PERFILES,
        GRUPOS.ANALITICA,
        GRUPOS.SEGUIMIENTO,
        GRUPOS.PIPELINE,
        GRUPOS.PIPELINE_TABLERO,
        GRUPOS.PIPELINE_CREAR,
        GRUPOS.PIPELINE_CLONAR,
        GRUPOS.PIPELINE_HITOS,
        GRUPOS.PIPELINE_ARCHIVAR,
        GRUPOS.PIPELINE_CHAT,
        GRUPOS.PIPELINE_AUDITORIA,
        GRUPOS.PIPELINE_EVALUACIONES,
        GRUPOS.CONSULTA_VACANTES,
        GRUPOS.POSTULACION,
        GRUPOS.ALERTAS,
        GRUPOS.NOTIFICACIONES,
        GRUPOS.RENDICION,
      ]
        .map((grupo) => grupo.id)
        .sort(),
    );
  });

  it("sembrar never writes anything but groups", async () => {
    const repository = makeComponenteRepository();

    await new AdministradorMatrizFactory(repository).sembrar();

    expect(repository.sincronizarAcciones).not.toHaveBeenCalled();
    expect(repository.asignarRaices).not.toHaveBeenCalled();
  });
});
