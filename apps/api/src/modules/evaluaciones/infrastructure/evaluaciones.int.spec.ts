import { randomBytes, randomUUID } from "node:crypto";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { asc, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { makeTestDb, truncateAll } from "../../../../test/setup/db";
import { makeDatosPlantilla } from "../../../../test/setup/evaluaciones-doubles";
import { sembrarRama } from "../../../../test/setup/ramas";
import {
  applications,
  correccionesManuales,
  evaluacionesTecnicas,
  hitos,
  opcionesRespuesta,
  plantillasTest,
  preguntas,
  recordatorios,
  respuestasCandidato,
  resultadosTecnologia,
} from "../../../database/schema/index";
import { Cipher } from "../../../shared/crypto/cipher";
import { AppLogger } from "../../../shared/logger/app.logger";
import { hoyArgentina } from "../../../shared/time/fecha-argentina";
import { datosDesde } from "../application/datos-plantilla";
import { AsignarEvaluacionUseCase } from "../application/use-cases/asignar-evaluacion.use-case";
import { CalificarRespuestaUseCase } from "../application/use-cases/calificar-respuesta.use-case";
import { CerrarEvaluacionesDeRamaUseCase } from "../application/use-cases/cerrar-evaluaciones-de-rama.use-case";
import { ConsolidarResultadosUseCase } from "../application/use-cases/consolidar-resultados.use-case";
import { EmitirVeredictoUseCase } from "../application/use-cases/emitir-veredicto.use-case";
import { EntregarEvaluacionUseCase } from "../application/use-cases/entregar-evaluacion.use-case";
import { IniciarEvaluacionUseCase } from "../application/use-cases/iniciar-evaluacion.use-case";
import { PonerAlDiaUseCase } from "../application/use-cases/poner-al-dia.use-case";
import { RegistrarRespuestaUseCase } from "../application/use-cases/registrar-respuesta.use-case";
import { EvaluacionVigenteError, PlantillaEnUsoError } from "../domain/errors/evaluaciones.errors";
import { PlantillaTest } from "../domain/plantilla-test";
import { OpcionRespuesta, PreguntaOpcionMultiple } from "../domain/pregunta";
import { DrizzleCatalogoPlantillas } from "./drizzle-catalogo-plantillas.repository";
import { DrizzleRepositorioEvaluaciones } from "./drizzle-evaluaciones.repository";
import { DrizzleRepositorioResultados } from "./drizzle-resultados.repository";

const { pool, db } = makeTestDb();
const catalogo = new DrizzleCatalogoPlantillas(db);
const cipher = Cipher.fromBase64(randomBytes(32).toString("base64"));
const evaluaciones = new DrizzleRepositorioEvaluaciones(db, cipher);
const resultados = new DrizzleRepositorioResultados(db);

/** Two questions and two options, saved as a request would be: with ids of their own. */
const datos = (titulo = "Backend") =>
  datosDesde({
    titulo,
    descripcion: "Node",
    tecnologias: ["Node.js"],
    duracionMinutos: 45,
    puntajeAprobacion: 60,
    preguntas: [
      {
        tipo: "opcion_multiple",
        enunciado: "¿Qué es el event loop?",
        puntaje: 40,
        tecnologia: "Node.js",
        opciones: [
          { texto: "Un bucle", esCorrecta: true },
          { texto: "Un hilo", esCorrecta: false },
        ],
      },
      { tipo: "codigo", enunciado: "Implementá un debounce", puntaje: 60, tecnologia: null, lenguaje: "TypeScript", rubrica: "Cancela la anterior", plantillaCodigo: "// acá" },
    ],
  });

/** A question whose ids are real uuids, unlike the doubles': the columns take nothing else. */
const preguntaNueva = () =>
  new PreguntaOpcionMultiple({ id: randomUUID(), enunciado: "¿Qué hook memoiza un valor?", puntaje: 40, tecnologia: null }, [
    new OpcionRespuesta(randomUUID(), "useMemo", true),
    new OpcionRespuesta(randomUUID(), "useEffect", false),
  ]);

async function agregar() {
  const plantilla = PlantillaTest.borrador(datos());
  await catalogo.agregar(plantilla);

  return plantilla;
}

const publicar = (id: string) =>
  catalogo.modificar(id, (plantilla, otras) => {
    plantilla.publicar(new Date("2026-12-22T12:00:00Z"));
    otras.find((otra) => otra.estado === "Activa")?.archivar();
  });

const derivar = (id: string) => catalogo.derivar(id, (origen, familia) => origen.clonarVersion(familia.map((version) => version.datos.version)));

const idsDePreguntas = async (plantillaId: string) =>
  (await db.select({ id: preguntas.id }).from(preguntas).where(eq(preguntas.plantillaId, plantillaId)).orderBy(asc(preguntas.orden))).map((fila) => fila.id);

beforeEach(async () => {
  await truncateAll(db);
});

afterAll(async () => {
  await truncateAll(db);
  await pool.end();
});

describe("DrizzleCatalogoPlantillas", () => {
  it("reads back what it stored, with questions and options in order", async () => {
    const plantilla = await agregar();

    expect((await catalogo.buscarPorId(plantilla.id))?.toModel()).toEqual(plantilla.toModel());
    expect((await catalogo.listar()).map((otra) => otra.toModel())).toEqual([plantilla.toModel()]);
  });

  it("finds nothing under an unknown id", async () => {
    const id = "00000000-0000-4000-8000-000000000000";

    expect(await catalogo.buscarPorId(id)).toBeNull();
    expect(await publicar(id)).toBeNull();
    expect(await derivar(id)).toBeNull();
    expect(await catalogo.descartar(id, () => {})).toBe(false);
  });

  it("never gives two derived versions the same number", async () => {
    const original = await agregar();
    await publicar(original.id);

    const derivadas = await Promise.all([derivar(original.id), derivar(original.id), derivar(original.id)]);

    expect(derivadas.map((derivada) => derivada?.datos.version).sort()).toEqual(["1.1", "1.2", "1.3"]);
  });

  it("leaves one active version, however many are published at once", async () => {
    const original = await agregar();
    await publicar(original.id);
    const segunda = await derivar(original.id);
    const tercera = await derivar(original.id);

    await Promise.all([publicar(segunda?.id ?? ""), publicar(tercera?.id ?? "")]);

    const estados = (await catalogo.listar()).map((plantilla) => plantilla.estado);
    expect(estados.filter((estado) => estado === "Activa")).toHaveLength(1);
    expect(estados.filter((estado) => estado === "Archivada")).toHaveLength(2);
  });

  it("replaces the questions on an edit and keeps their order", async () => {
    const plantilla = await agregar();
    const antes = await idsDePreguntas(plantilla.id);

    await catalogo.modificar(plantilla.id, (actual) => actual.editar(makeDatosPlantilla({ titulo: "Frontend", preguntas: [preguntaNueva(), ...datos().preguntas] })));

    const leida = (await catalogo.buscarPorId(plantilla.id))?.toModel();
    expect(leida?.titulo).toBe("Frontend");
    expect(leida?.preguntas.map((pregunta) => pregunta.enunciado)).toEqual(["¿Qué hook memoiza un valor?", "¿Qué es el event loop?", "Implementá un debounce"]);
    expect((await idsDePreguntas(plantilla.id)).filter((id) => antes.includes(id))).toEqual([]);
  });

  it("leaves the questions and their ids as they were on a change of state", async () => {
    const plantilla = await agregar();
    const antes = await idsDePreguntas(plantilla.id);

    await publicar(plantilla.id);
    await catalogo.modificar(plantilla.id, (actual) => actual.archivar());

    expect(await idsDePreguntas(plantilla.id)).toEqual(antes);
    expect((await catalogo.buscarPorId(plantilla.id))?.estado).toBe("Archivada");
  });

  it("stores nothing of a change that is refused", async () => {
    const plantilla = await agregar();

    await expect(
      catalogo.modificar(plantilla.id, (actual) => {
        actual.editar(datos("Otro"));
        throw new Error("rechazado");
      }),
    ).rejects.toThrow("rechazado");

    expect((await catalogo.buscarPorId(plantilla.id))?.toModel()).toEqual(plantilla.toModel());
  });

  it("deletes a discarded draft with its questions and options", async () => {
    const plantilla = await agregar();

    expect(await catalogo.descartar(plantilla.id, (actual) => actual.descartar())).toBe(true);

    expect(await db.select().from(plantillasTest)).toEqual([]);
    expect(await db.select().from(preguntas)).toEqual([]);
    expect(await db.select().from(opcionesRespuesta)).toEqual([]);
  });
});

describe("DrizzleRepositorioEvaluaciones", () => {
  /** An active template and an open published branch. */
  async function preparar() {
    const plantilla = await agregar();
    await publicar(plantilla.id);

    return { plantillaId: plantilla.id, ...(await sembrarRama(db)) };
  }

  const asignar = ({ ramaId, plantillaId, recruiterId }: { ramaId: string; plantillaId: string; recruiterId: string }) =>
    new AsignarEvaluacionUseCase(evaluaciones, new EventEmitter2(), new AppLogger()).execute(recruiterId, { ramaId, plantillaId, fechaLimite: "2099-01-31T23:59:00-03:00" });

  const cerrar = (ramaId: string) => new CerrarEvaluacionesDeRamaUseCase(evaluaciones, new AppLogger()).execute(ramaId);

  it("leaves one evaluation when the same template is assigned twice at once", async () => {
    const datos = await preparar();

    const intentos = await Promise.allSettled([asignar(datos), asignar(datos)]);

    expect(intentos.map((intento) => intento.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(intentos.find((intento) => intento.status === "rejected")).toMatchObject({ reason: expect.any(EvaluacionVigenteError) });
    expect(await db.select().from(evaluacionesTecnicas)).toHaveLength(1);
  });

  it("records the Hito with the branch's status, and counts it as activity on the branch", async () => {
    const datos = await preparar();

    const asignada = await asignar(datos);

    const [hito] = await db.select().from(hitos).where(eq(hitos.ramaId, datos.ramaId));
    const [rama] = await db.select().from(applications).where(eq(applications.id, datos.ramaId));
    expect(hito).toMatchObject({ tipo: "Evaluación asignada", status: "Entrevista Técnica", autorId: datos.recruiterId, date: hoyArgentina() });
    expect(rama).toMatchObject({ status: "Entrevista Técnica", lastUpdated: hoyArgentina() });
    const leida = await evaluaciones.buscarPorId(asignada.id);
    expect(leida?.evaluacion.toModel(leida.rama, datos.recruiterId)).toEqual(asignada);
  });

  it("refuses to edit a template that was just assigned", async () => {
    const datosDeRama = await preparar();
    await asignar(datosDeRama);

    await expect(catalogo.modificar(datosDeRama.plantillaId, (plantilla) => plantilla.editar(datos("Otro")))).rejects.toThrow(PlantillaEnUsoError);
    expect((await catalogo.buscarPorId(datosDeRama.plantillaId))?.toResumen()).toMatchObject({ titulo: "Backend", evaluaciones: 1 });
  });

  it("assigns nothing to an external branch", async () => {
    const { plantillaId } = await preparar();
    const { ramaId } = await sembrarRama(db, { externa: true });
    const crear = vi.fn();

    expect(await evaluaciones.agregar(ramaId, plantillaId, crear)).toBeNull();
    expect(crear).not.toHaveBeenCalled();
  });

  it("shows each evaluation to the parties of its branch only", async () => {
    const datos = await preparar();
    const { id } = await asignar(datos);

    for (const parte of [datos.postulanteId, datos.recruiterId]) {
      expect((await evaluaciones.listar(parte)).map(({ evaluacion }) => evaluacion.id)).toEqual([id]);
    }

    expect(await evaluaciones.listar(randomUUID())).toEqual([]);
    expect(await evaluaciones.listar(datos.postulanteId, randomUUID())).toEqual([]);
    expect(await evaluaciones.tecnologiasDeRama(datos.ramaId, datos.recruiterId)).toEqual(["Node.js"]);
    expect(await evaluaciones.tecnologiasDeRama(datos.ramaId, datos.postulanteId)).toBeNull();
  });

  it("cancels what was unfinished when a branch closed, even if it is open again", async () => {
    const datos = await preparar();
    const { id } = await asignar(datos);
    await db.insert(hitos).values({ ramaId: datos.ramaId, date: hoyArgentina(), status: "Entrevista Técnica", tipo: "Archivo" });

    await cerrar(datos.ramaId);

    expect((await evaluaciones.buscarPorId(id))?.evaluacion.estado).toBe("Archivada");
  });

  it("leaves the evaluations of an open branch as they are", async () => {
    const datos = await preparar();
    const { id } = await asignar(datos);

    await cerrar(datos.ramaId);

    expect((await evaluaciones.buscarPorId(id))?.evaluacion.estado).toBe("Asignada");
  });

  /** The deadline `asignar` gives, and instants around it. */
  const LIMITE = new Date("2099-01-31T23:59:00-03:00");
  const horasAntes = (horas: number) => new Date(LIMITE.getTime() - horas * 60 * 60 * 1000);

  /** An evaluation of the active template on a branch of its own. */
  async function asignarEnRamaNueva(plantillaId: string) {
    const rama = await sembrarRama(db);
    const { id } = await asignar({ plantillaId, ...rama });

    return { id, ...rama };
  }

  const registrarArchivo = (ramaId: string) => db.insert(hitos).values({ ramaId, date: hoyArgentina(), status: "Entrevista Técnica", tipo: "Archivo" });

  const archivar = async (ramaId: string) => {
    await registrarArchivo(ramaId);
    await db.update(applications).set({ archived: true }).where(eq(applications.id, ramaId));
  };

  it("writes the deadline's reminder with the evaluation, unless it has a day of notice or less", async () => {
    const datos = await preparar();
    const { id } = await asignar(datos);
    const { ramaId, recruiterId } = await sembrarRama(db);
    await new AsignarEvaluacionUseCase(evaluaciones, new EventEmitter2(), new AppLogger()).execute(recruiterId, {
      ramaId,
      plantillaId: datos.plantillaId,
      fechaLimite: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    });

    expect(await db.select().from(recordatorios)).toEqual([
      expect.objectContaining({ ramaId: datos.ramaId, evaluacionId: id, fechaVencimiento: "2099-01-31", diasInactividad: 0, estado: "pendiente" }),
    ]);
  });

  it("finds for the sweep what is overdue or left behind by a closed branch, and nothing else", async () => {
    const { plantillaId, ...abierta } = await preparar();
    const { id: vigente } = await asignar({ plantillaId, ...abierta });
    const archivada = await asignarEnRamaNueva(plantillaId);
    await archivar(archivada.ramaId);
    const reactivada = await asignarEnRamaNueva(plantillaId);
    await registrarArchivo(reactivada.ramaId);
    const corregida = await asignarEnRamaNueva(plantillaId);
    await db.update(evaluacionesTecnicas).set({ estado: "Corregida" }).where(eq(evaluacionesTecnicas.id, corregida.id));
    await archivar(corregida.ramaId);
    // Assigned after the branch was archived and reactivated.
    const posterior = await sembrarRama(db);
    await registrarArchivo(posterior.ramaId);
    const { id: asignadaDespues } = await asignar({ plantillaId, ...posterior });

    expect((await evaluaciones.buscarPorCerrar(new Date())).sort()).toEqual([archivada.id, reactivada.id].sort());
    expect((await evaluaciones.buscarPorCerrar(LIMITE)).sort()).toEqual([vigente, archivada.id, reactivada.id, asignadaDespues].sort());
  });

  it("claims a reminder once, within the day before the deadline", async () => {
    const datos = await preparar();
    const { id } = await asignar(datos);

    expect(await evaluaciones.reclamarRecordatorios(horasAntes(25))).toEqual([]);
    expect(await evaluaciones.reclamarRecordatorios(LIMITE)).toEqual([]);

    const reclamos = await Promise.all([evaluaciones.reclamarRecordatorios(horasAntes(24)), evaluaciones.reclamarRecordatorios(horasAntes(24))]);

    expect(reclamos.flat().map(({ evaluacion }) => evaluacion.id)).toEqual([id]);
    expect(await evaluaciones.reclamarRecordatorios(horasAntes(1))).toEqual([]);
    expect(await db.select().from(recordatorios)).toEqual([expect.objectContaining({ estado: "notificado" })]);
  });

  it("reminds neither a test already started nor one of a closed branch", async () => {
    const { plantillaId, ...abierta } = await preparar();
    const { id: empezada } = await asignar({ plantillaId, ...abierta });
    await db.update(evaluacionesTecnicas).set({ estado: "EnCurso" }).where(eq(evaluacionesTecnicas.id, empezada));
    const archivada = await asignarEnRamaNueva(plantillaId);
    await archivar(archivada.ramaId);
    const reactivada = await asignarEnRamaNueva(plantillaId);
    await registrarArchivo(reactivada.ramaId);

    expect(await evaluaciones.reclamarRecordatorios(horasAntes(1))).toEqual([]);
  });

  describe("taking a test", () => {
    const ponerAlDia = () => new PonerAlDiaUseCase(evaluaciones, new EventEmitter2(), new AppLogger());
    const responder = () => new RegistrarRespuestaUseCase(evaluaciones, ponerAlDia(), new AppLogger());
    const entregar = () => new EntregarEvaluacionUseCase(evaluaciones, ponerAlDia(), new AppLogger());

    /** A started attempt, and the ids the database gave its two questions and the correct option. */
    async function empezar() {
      const datos = await preparar();
      const { id } = await asignar(datos);
      await new IniciarEvaluacionUseCase(evaluaciones, ponerAlDia(), new AppLogger()).execute(datos.postulanteId, id);
      const [eleccion = "", codigo = ""] = await idsDePreguntas(datos.plantillaId);
      const opciones = await db.select().from(opcionesRespuesta).where(eq(opcionesRespuesta.preguntaId, eleccion));
      const correcta = opciones.find((opcion) => opcion.esCorrecta)?.id ?? "";

      return { ...datos, id, eleccion, codigo, correcta };
    }

    const filas = () => db.select().from(respuestasCandidato);

    it("leaves one row when two saves of one question run at once, and none once it is emptied", async () => {
      const { postulanteId, id, codigo } = await empezar();

      await Promise.all([responder().execute(postulanteId, id, codigo, "const a = 1;"), responder().execute(postulanteId, id, codigo, "const b = 2;")]);

      expect(await filas()).toHaveLength(1);
      await responder().execute(postulanteId, id, codigo, "");
      expect(await filas()).toEqual([]);
    });

    it("never leaves a saved answer out of the score when delivering and saving at once", async () => {
      const { postulanteId, id, eleccion, correcta } = await empezar();

      const [guardado] = await Promise.allSettled([responder().execute(postulanteId, id, eleccion, correcta), entregar().execute(postulanteId, id)]);

      const leida = await evaluaciones.buscarPorId(id);
      expect(leida?.evaluacion.estado).toBe("Corregida");
      expect(await filas()).toHaveLength(guardado.status === "fulfilled" ? 1 : 0);
      expect(leida?.evaluacion.datos.puntajeObtenido).toBe(guardado.status === "fulfilled" ? 40 : 0);
    });

    it("has the sweep deliver an overdue attempt, dated at the end of its time", async () => {
      const { postulanteId, id, eleccion, correcta, ramaId } = await empezar();
      await responder().execute(postulanteId, id, eleccion, correcta);
      expect(await evaluaciones.buscarPorCerrar(new Date())).toEqual([]);
      const fechaInicio = new Date(Date.now() - 2 * 60 * 60 * 1000);
      await db.update(evaluacionesTecnicas).set({ fechaInicio }).where(eq(evaluacionesTecnicas.id, id));

      expect(await evaluaciones.buscarPorCerrar(new Date())).toEqual([id]);
      await ponerAlDia().execute(id);

      expect((await evaluaciones.buscarPorId(id))?.evaluacion.datos).toMatchObject({
        estado: "Corregida",
        fechaEntrega: new Date(fechaInicio.getTime() + 45 * 60_000),
        puntajeObtenido: 40,
      });
      expect((await db.select().from(hitos).where(eq(hitos.ramaId, ramaId))).map((hito) => hito.tipo).sort()).toEqual([
        "Evaluación asignada",
        "Evaluación corregida",
        "Evaluación entregada",
      ]);
      expect(await evaluaciones.buscarPorCerrar(new Date())).toEqual([]);
    });
  });

  describe("correcting a test", () => {
    const ponerAlDia = () => new PonerAlDiaUseCase(evaluaciones, new EventEmitter2(), new AppLogger());
    const calificar = () => new CalificarRespuestaUseCase(evaluaciones, ponerAlDia(), new AppLogger());
    const emitir = () => new EmitirVeredictoUseCase(evaluaciones, ponerAlDia(), new AppLogger());
    const OBSERVACIONES = "No cancela la llamada anterior";

    /** A delivered attempt with its code item still to be scored. */
    async function entregada() {
      const datos = await preparar();
      const { id } = await asignar(datos);
      await new IniciarEvaluacionUseCase(evaluaciones, ponerAlDia(), new AppLogger()).execute(datos.postulanteId, id);
      const [, codigo = ""] = await idsDePreguntas(datos.plantillaId);
      await new RegistrarRespuestaUseCase(evaluaciones, ponerAlDia(), new AppLogger()).execute(datos.postulanteId, id, codigo, "const a = 1;");
      await new EntregarEvaluacionUseCase(evaluaciones, ponerAlDia(), new AppLogger()).execute(datos.postulanteId, id);
      const [respuesta] = await db.select().from(respuestasCandidato);

      return { ...datos, id, respuestaId: respuesta?.id ?? "" };
    }

    const puntuar = ({ recruiterId, id, respuestaId }: Awaited<ReturnType<typeof entregada>>, puntaje: number) =>
      calificar().execute(recruiterId, id, respuestaId, { puntaje, observaciones: OBSERVACIONES });

    it("stores the observations encrypted, one row per item, and reads them back", async () => {
      const datos = await entregada();

      await puntuar(datos, 20);
      const correccion = await puntuar(datos, 45);

      const filas = await db.select().from(correccionesManuales);
      expect(filas).toEqual([expect.objectContaining({ respuestaId: datos.respuestaId, evaluadorUsuarioId: datos.recruiterId, puntajeAjustado: 45 })]);
      expect(filas[0]?.observaciones).not.toContain(OBSERVACIONES);
      expect(cipher.decryptText(filas[0]?.observaciones ?? "")).toBe(OBSERVACIONES);
      expect(correccion.items).toEqual([expect.objectContaining({ correccion: expect.objectContaining({ puntaje: 45, observaciones: OBSERVACIONES, evaluador: "Bruno Sosa" }) })]);
    });

    it("issues one verdict when two are asked for at once", async () => {
      const datos = await entregada();
      await puntuar(datos, 45);

      const intentos = await Promise.allSettled([emitir().execute(datos.recruiterId, datos.id), emitir().execute(datos.recruiterId, datos.id)]);

      expect(intentos.map((intento) => intento.status).sort()).toEqual(["fulfilled", "rejected"]);
      expect((await db.select().from(hitos).where(eq(hitos.ramaId, datos.ramaId))).filter((hito) => hito.tipo === "Evaluación corregida")).toHaveLength(1);
    });

    it("leaves a verdict or a cancelled evaluation when the branch is archived while issuing it", async () => {
      const datos = await entregada();
      await puntuar(datos, 45);

      const [veredicto] = await Promise.allSettled([emitir().execute(datos.recruiterId, datos.id), archivar(datos.ramaId)]);
      await cerrar(datos.ramaId);

      const leida = await evaluaciones.buscarPorId(datos.id);
      const emitido = veredicto.status === "fulfilled";
      expect(leida?.evaluacion.estado).toBe("Archivada");
      expect(leida?.evaluacion.datos.fechaVeredicto === null).toBe(!emitido);
      expect(leida?.evaluacion.datos.puntajeObtenido).toBe(emitido ? 45 : null);
    });
  });

  describe("the ROI of the branch's CvVersion", () => {
    /** An evaluation of `sembrarRama`'s branch with a verdict. */
    async function corregida(aprobada: boolean) {
      const datos = await preparar();
      await db.update(applications).set({ status: "RRHH" }).where(eq(applications.id, datos.ramaId));
      const { id } = await asignar(datos);
      await db.update(evaluacionesTecnicas).set({ estado: "Corregida", fechaVeredicto: new Date(), puntajeObtenido: 0, aprobada }).where(eq(evaluacionesTecnicas.id, id));

      return { ...datos, id };
    }

    const DEL_PERFIL = { perfil: "v1", postulaciones: 1 };

    it("counts the branch only thanks to this evaluation while it has no interview Hito", async () => {
      const { id, ramaId } = await corregida(true);

      expect(await evaluaciones.rendimientoDelPerfil(id)).toEqual({ ...DEL_PERFIL, entrevistas: 1, soloPorEsta: true });

      await db.insert(hitos).values({ ramaId, tipo: "Entrevista Técnica", date: "2026-12-02", status: "Entrevista Técnica" });
      expect(await evaluaciones.rendimientoDelPerfil(id)).toEqual({ ...DEL_PERFIL, entrevistas: 1, soloPorEsta: false });
    });

    it("is not this evaluation's alone when the branch has another approved one", async () => {
      const { id } = await corregida(true);
      const [fila] = await db.select().from(evaluacionesTecnicas).where(eq(evaluacionesTecnicas.id, id));

      if (!fila) {
        throw new Error("Missing the evaluation");
      }

      await db.insert(evaluacionesTecnicas).values({ ...fila, id: randomUUID() });

      expect(await evaluaciones.rendimientoDelPerfil(id)).toEqual({ ...DEL_PERFIL, entrevistas: 1, soloPorEsta: false });
    });

    it("counts no interview for a failed one", async () => {
      const { id } = await corregida(false);

      expect(await evaluaciones.rendimientoDelPerfil(id)).toEqual({ ...DEL_PERFIL, entrevistas: 0, soloPorEsta: true });
    });
  });

  describe("DrizzleRepositorioResultados", () => {
    /** An evaluation of a branch of its own with a verdict, or cancelled before one. */
    async function sinConsolidar(plantillaId: string, { conVeredicto = true } = {}) {
      const { id } = await asignarEnRamaNueva(plantillaId);
      await db
        .update(evaluacionesTecnicas)
        .set(conVeredicto ? { estado: "Corregida", fechaVeredicto: new Date(), puntajeObtenido: 0, aprobada: false } : { estado: "Archivada" })
        .where(eq(evaluacionesTecnicas.id, id));

      return id;
    }

    const consolidar = (id: string) => new ConsolidarResultadosUseCase(evaluaciones, resultados, new AppLogger()).execute(id);

    it("stores each result once, however many times it is consolidated", async () => {
      const { plantillaId } = await preparar();
      const id = await sinConsolidar(plantillaId);

      await Promise.all([consolidar(id), consolidar(id)]);

      expect(await db.select().from(resultadosTecnologia)).toEqual([
        expect.objectContaining({ evaluacionId: id, tecnologia: "Node.js", puntajeObtenido: 0, puntajeMaximo: 40, aprobada: false }),
      ]);
    });

    it("finds what was not consolidated, and skips one stored, one without technologies and one cancelled", async () => {
      const { plantillaId } = await preparar();
      const pendiente = await sinConsolidar(plantillaId);
      await consolidar(await sinConsolidar(plantillaId));
      await sinConsolidar(plantillaId, { conVeredicto: false });
      const sinTecnologias = PlantillaTest.borrador(makeDatosPlantilla({ puntajeAprobacion: 40, preguntas: [preguntaNueva()] }));
      await catalogo.agregar(sinTecnologias);
      await publicar(sinTecnologias.id);
      await sinConsolidar(sinTecnologias.id);

      expect(await resultados.buscarSinConsolidar()).toEqual([pendiente]);
    });
  });
});
