import { Inject, Injectable } from "@nestjs/common";
import { type ApplicationStatus, TERMINAL_STATUSES, type Tecnologia } from "@repo/models";
import { and, desc, eq, getTableColumns, inArray, isNotNull, lt, max, or } from "drizzle-orm";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/database.module";
import { applications, empresas, evaluacionesTecnicas, hitos, plantillasTest, usuarios, vacantes } from "../../../database/schema/index";
import { hoyArgentina } from "../../../shared/time/fecha-argentina";
import { EvaluacionTecnica } from "../domain/evaluacion-tecnica";
import type { EvaluacionConRama, RamaDeEvaluacion, RepositorioEvaluaciones } from "../domain/evaluaciones.repository";
import type { PlantillaTest } from "../domain/plantilla-test";
import { cargarPlantillas } from "./drizzle-catalogo-plantillas.repository";

type Transaccion = Parameters<Parameters<Database["transaction"]>[0]>[0];
type Conexion = Database | Transaccion;
type FilaEvaluacion = typeof evaluacionesTecnicas.$inferSelect;

/** The published branches among the given ones, by id. */
async function cargarRamas(db: Conexion, ids: readonly string[]): Promise<Map<string, RamaDeEvaluacion>> {
  if (ids.length === 0) {
    return new Map();
  }

  const filas = await db
    .select({
      id: applications.id,
      usuarioId: applications.usuarioId,
      recruiterUsuarioId: applications.recruiterUsuarioId,
      status: applications.status,
      archivada: applications.archived,
      puesto: vacantes.titulo,
      empresa: empresas.nombre,
      postulante: usuarios.nombreCompleto,
    })
    .from(applications)
    .innerJoin(vacantes, eq(applications.vacanteId, vacantes.id))
    .innerJoin(empresas, eq(vacantes.empresaId, empresas.id))
    .innerJoin(usuarios, eq(applications.usuarioId, usuarios.id))
    .where(and(inArray(applications.id, [...ids]), isNotNull(applications.recruiterUsuarioId)));
  const cierres = await db
    .select({ ramaId: hitos.ramaId, ultimo: max(hitos.registradoEn) })
    .from(hitos)
    .where(and(inArray(hitos.ramaId, [...ids]), or(eq(hitos.tipo, "Archivo"), inArray(hitos.status, [...TERMINAL_STATUSES]))))
    .groupBy(hitos.ramaId);
  const ultimoCierre = new Map(cierres.map(({ ramaId, ultimo }) => [ramaId, ultimo]));

  return new Map(
    filas.map(({ recruiterUsuarioId, status, ...fila }) => [
      fila.id,
      { ...fila, recruiterUsuarioId: recruiterUsuarioId as string, status: status as ApplicationStatus, ultimoCierre: ultimoCierre.get(fila.id) ?? null },
    ]),
  );
}

/** Rebuilds the evaluations of the given rows, each with the template it was assigned from. */
async function cargarEvaluaciones(db: Conexion, filas: readonly FilaEvaluacion[]): Promise<EvaluacionTecnica[]> {
  if (filas.length === 0) {
    return [];
  }

  const filasPlantilla = await db
    .select()
    .from(plantillasTest)
    .where(inArray(plantillasTest.id, [...new Set(filas.map((fila) => fila.plantillaId))]));
  const plantillas = new Map((await cargarPlantillas(db, filasPlantilla)).map((plantilla) => [plantilla.id, plantilla]));

  return filas.map(({ plantillaId, ...fila }) => EvaluacionTecnica.hidratar({ ...fila, plantilla: plantillas.get(plantillaId) as PlantillaTest }));
}

/** Each evaluation of the given rows with its branch, in the same order. */
async function conSusRamas(db: Conexion, filas: readonly FilaEvaluacion[]): Promise<EvaluacionConRama[]> {
  const evaluaciones = await cargarEvaluaciones(db, filas);
  const ramas = await cargarRamas(db, [...new Set(filas.map((fila) => fila.ramaId))]);

  return evaluaciones.map((evaluacion) => ({ evaluacion, rama: ramas.get(evaluacion.datos.ramaId) as RamaDeEvaluacion }));
}

/**
 * Appends to the branch the Hitos the evaluation asked for, one per statement so that each gets its own time. They keep
 * the branch's status, and count as activity on it, except the one that says the Postulante never showed up.
 */
async function guardarHitos(tx: Transaccion, evaluacion: EvaluacionTecnica, rama: RamaDeEvaluacion): Promise<void> {
  for (const { tipo, observaciones, autorId, momento } of evaluacion.tomarHitos()) {
    const fecha = hoyArgentina(momento);
    await tx.insert(hitos).values({ ramaId: rama.id, date: fecha, status: rama.status, tipo, observaciones, autorId });

    if (tipo !== "Evaluación vencida") {
      await tx
        .update(applications)
        .set({ lastUpdated: fecha })
        .where(and(eq(applications.id, rama.id), lt(applications.lastUpdated, fecha)));
    }
  }
}

/**
 * Every write locks the branch first, the same row that archiving it and adding a Hito lock, so none of them can happen
 * halfway through another and two writes of one branch run one after the other.
 */
@Injectable()
export class DrizzleRepositorioEvaluaciones implements RepositorioEvaluaciones {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async agregar(
    ramaId: string,
    plantillaId: string,
    crear: (rama: RamaDeEvaluacion, plantilla: PlantillaTest, existentes: readonly EvaluacionTecnica[]) => EvaluacionTecnica,
  ): Promise<EvaluacionConRama | null> {
    return this.db.transaction(async (tx) => {
      await tx.select({ id: applications.id }).from(applications).where(eq(applications.id, ramaId)).for("update");
      const rama = (await cargarRamas(tx, [ramaId])).get(ramaId);

      // `share` keeps the template from being edited or archived until this commits.
      const filasPlantilla = await tx.select().from(plantillasTest).where(eq(plantillasTest.id, plantillaId)).for("share");
      const [plantilla] = await cargarPlantillas(tx, filasPlantilla);

      if (!rama || !plantilla) {
        return null;
      }

      const existentes = await cargarEvaluaciones(tx, await tx.select().from(evaluacionesTecnicas).where(eq(evaluacionesTecnicas.ramaId, ramaId)));
      const evaluacion = crear(rama, plantilla, existentes);
      const { plantilla: asignada, ...datos } = evaluacion.datos;
      await tx.insert(evaluacionesTecnicas).values({ ...datos, plantillaId: asignada.id });
      await guardarHitos(tx, evaluacion, rama);

      return { evaluacion, rama };
    });
  }

  async modificar(id: string, cambio: (evaluacion: EvaluacionTecnica, rama: RamaDeEvaluacion) => void): Promise<EvaluacionConRama | null> {
    return this.db.transaction(async (tx) => {
      const [encontrada] = await tx.select({ ramaId: evaluacionesTecnicas.ramaId }).from(evaluacionesTecnicas).where(eq(evaluacionesTecnicas.id, id));

      if (!encontrada) {
        return null;
      }

      await tx.select({ id: applications.id }).from(applications).where(eq(applications.id, encontrada.ramaId)).for("update");
      const filas = await tx.select().from(evaluacionesTecnicas).where(eq(evaluacionesTecnicas.id, id)).for("update");
      const [hallada] = await conSusRamas(tx, filas);

      if (!hallada) {
        return null;
      }

      const { evaluacion, rama } = hallada;
      cambio(evaluacion, rama);
      const { estado, fechaInicio, fechaEntrega, fechaVeredicto, puntajeObtenido, aprobada } = evaluacion.datos;
      await tx.update(evaluacionesTecnicas).set({ estado, fechaInicio, fechaEntrega, fechaVeredicto, puntajeObtenido, aprobada }).where(eq(evaluacionesTecnicas.id, id));
      await guardarHitos(tx, evaluacion, rama);

      return { evaluacion, rama };
    });
  }

  async buscarPorId(id: string): Promise<EvaluacionConRama | null> {
    const filas = await this.db.select().from(evaluacionesTecnicas).where(eq(evaluacionesTecnicas.id, id));
    const [hallada] = await conSusRamas(this.db, filas);

    return hallada ?? null;
  }

  async listar(usuarioId: string, ramaId?: string): Promise<EvaluacionConRama[]> {
    const filas = await this.db
      .select(getTableColumns(evaluacionesTecnicas))
      .from(evaluacionesTecnicas)
      .innerJoin(applications, eq(evaluacionesTecnicas.ramaId, applications.id))
      .where(and(or(eq(applications.usuarioId, usuarioId), eq(applications.recruiterUsuarioId, usuarioId)), ramaId === undefined ? undefined : eq(applications.id, ramaId)))
      .orderBy(desc(evaluacionesTecnicas.fechaAsignacion));

    return conSusRamas(this.db, filas);
  }

  async buscarPorRama(ramaId: string): Promise<EvaluacionTecnica[]> {
    return cargarEvaluaciones(this.db, await this.db.select().from(evaluacionesTecnicas).where(eq(evaluacionesTecnicas.ramaId, ramaId)));
  }

  async tecnologiasDeRama(ramaId: string, recruiterId: string): Promise<Tecnologia[] | null> {
    const [fila] = await this.db
      .select({ tecnologias: vacantes.tecnologiasRequeridas })
      .from(applications)
      .innerJoin(vacantes, eq(applications.vacanteId, vacantes.id))
      .where(and(eq(applications.id, ramaId), eq(applications.recruiterUsuarioId, recruiterId)));

    return fila ? (fila.tecnologias as Tecnologia[]) : null;
  }
}
