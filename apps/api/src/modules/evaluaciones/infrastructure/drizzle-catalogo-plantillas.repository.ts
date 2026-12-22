import { Inject, Injectable } from "@nestjs/common";
import type { Tecnologia } from "@repo/models";
import { and, arrayOverlaps, asc, count, eq, inArray } from "drizzle-orm";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/database.module";
import { evaluacionesTecnicas, opcionesRespuesta, plantillasTest, preguntas } from "../../../database/schema/index";
import type { CatalogoPlantillas } from "../domain/catalogo-plantillas.repository";
import { PlantillaTest } from "../domain/plantilla-test";
import { OpcionRespuesta, type Pregunta, PreguntaCodigo, PreguntaOpcionMultiple } from "../domain/pregunta";

type Transaccion = Parameters<Parameters<Database["transaction"]>[0]>[0];
type Conexion = Database | Transaccion;
type FilaPlantilla = typeof plantillasTest.$inferSelect;
type FilaPregunta = typeof preguntas.$inferSelect;
type FilaOpcion = typeof opcionesRespuesta.$inferSelect;

function preguntaDesde(fila: FilaPregunta, opciones: readonly FilaOpcion[]): Pregunta {
  const { id, enunciado, puntaje, tecnologia } = fila;
  const base = { id, enunciado, puntaje, tecnologia };

  if (fila.tipo === "opcion_multiple") {
    return new PreguntaOpcionMultiple(
      base,
      opciones.map((opcion) => new OpcionRespuesta(opcion.id, opcion.texto, opcion.esCorrecta)),
    );
  }

  return new PreguntaCodigo({ ...base, lenguaje: fila.lenguaje ?? "", rubrica: fila.rubrica ?? "", plantillaCodigo: fila.plantillaCodigo });
}

/** The rows under each key, in the order they come in. */
function agrupar<T>(filas: readonly T[], clave: (fila: T) => string): Map<string, T[]> {
  const grupos = new Map<string, T[]>();

  for (const fila of filas) {
    const grupo = grupos.get(clave(fila));

    if (grupo) {
      grupo.push(fila);
    } else {
      grupos.set(clave(fila), [fila]);
    }
  }

  return grupos;
}

/** Rebuilds the templates of the given rows, each with its questions and options in order and how often it was assigned. */
export async function cargarPlantillas(db: Conexion, filas: readonly FilaPlantilla[]): Promise<PlantillaTest[]> {
  if (filas.length === 0) {
    return [];
  }

  const ids = filas.map((fila) => fila.id);
  const filasPregunta = await db.select().from(preguntas).where(inArray(preguntas.plantillaId, ids)).orderBy(asc(preguntas.orden));
  const filasOpcion =
    filasPregunta.length === 0
      ? []
      : await db
          .select()
          .from(opcionesRespuesta)
          .where(
            inArray(
              opcionesRespuesta.preguntaId,
              filasPregunta.map((pregunta) => pregunta.id),
            ),
          )
          .orderBy(asc(opcionesRespuesta.orden));
  // A statement of its own, after the family is locked: a count taken by the locking read itself would miss an
  // assignment committed while it waited.
  const filasUso = await db
    .select({ plantillaId: evaluacionesTecnicas.plantillaId, total: count() })
    .from(evaluacionesTecnicas)
    .where(inArray(evaluacionesTecnicas.plantillaId, ids))
    .groupBy(evaluacionesTecnicas.plantillaId);
  const evaluacionesPorPlantilla = new Map(filasUso.map(({ plantillaId, total }) => [plantillaId, total]));
  const opcionesPorPregunta = agrupar(filasOpcion, (opcion) => opcion.preguntaId);
  const preguntasPorPlantilla = agrupar(filasPregunta, (pregunta) => pregunta.plantillaId);

  return filas.map(({ fechaCreacion: _fechaCreacion, ...fila }) =>
    PlantillaTest.hidratar({
      ...fila,
      preguntas: (preguntasPorPlantilla.get(fila.id) ?? []).map((pregunta) => preguntaDesde(pregunta, opcionesPorPregunta.get(pregunta.id) ?? [])),
      evaluaciones: evaluacionesPorPlantilla.get(fila.id) ?? 0,
    }),
  );
}

/** The columns a template's own changes can touch; its id and family never do. */
function columnasDe({ datos }: PlantillaTest) {
  const { titulo, descripcion, tecnologias, duracionMinutos, puntajeAprobacion, version, activa, fechaPublicacion } = datos;

  return { titulo, descripcion, tecnologias, duracionMinutos, puntajeAprobacion, version, activa, fechaPublicacion };
}

async function insertarPreguntas(tx: Transaccion, plantilla: PlantillaTest): Promise<void> {
  const modelos = plantilla.datos.preguntas.map((pregunta) => pregunta.toModel());

  if (modelos.length === 0) {
    return;
  }

  await tx.insert(preguntas).values(
    modelos.map((pregunta, orden) => ({
      id: pregunta.id,
      plantillaId: plantilla.id,
      tipo: pregunta.tipo,
      enunciado: pregunta.enunciado,
      puntaje: pregunta.puntaje,
      tecnologia: pregunta.tecnologia,
      orden,
      ...(pregunta.tipo === "codigo" && { lenguaje: pregunta.lenguaje, rubrica: pregunta.rubrica, plantillaCodigo: pregunta.plantillaCodigo }),
    })),
  );

  const opciones = modelos.flatMap((pregunta) =>
    pregunta.tipo === "opcion_multiple" ? pregunta.opciones.map((opcion, orden) => ({ ...opcion, preguntaId: pregunta.id, orden })) : [],
  );

  if (opciones.length > 0) {
    await tx.insert(opcionesRespuesta).values(opciones);
  }
}

async function insertar(tx: Transaccion, plantilla: PlantillaTest): Promise<void> {
  await tx.insert(plantillasTest).values({ id: plantilla.id, familiaId: plantilla.datos.familiaId, ...columnasDe(plantilla) });
  await insertarPreguntas(tx, plantilla);
}

/**
 * Locks every version of the template and returns them; empty when it does not exist. Every writer takes the row of the
 * first version before the others, so one that waited reads the family as the previous one left it, new versions
 * included. That row lasts as long as its family: a version is derived only from a published one, never discarded.
 */
async function bloquearFamilia(tx: Transaccion, id: string): Promise<PlantillaTest[]> {
  const [fila] = await tx.select({ familiaId: plantillasTest.familiaId }).from(plantillasTest).where(eq(plantillasTest.id, id));

  if (!fila) {
    return [];
  }

  await tx.select({ id: plantillasTest.id }).from(plantillasTest).where(eq(plantillasTest.id, fila.familiaId)).for("update");
  const filas = await tx.select().from(plantillasTest).where(eq(plantillasTest.familiaId, fila.familiaId)).orderBy(asc(plantillasTest.id)).for("update");

  return cargarPlantillas(tx, filas);
}

@Injectable()
export class DrizzleCatalogoPlantillas implements CatalogoPlantillas {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async listar(): Promise<PlantillaTest[]> {
    const filas = await this.db.select().from(plantillasTest).orderBy(asc(plantillasTest.fechaCreacion));

    return cargarPlantillas(this.db, filas);
  }

  async buscarPorTecnologia(tecnologias: readonly Tecnologia[]): Promise<PlantillaTest[]> {
    // `arrayOverlaps` refuses an empty list, and nothing overlaps one anyway.
    if (tecnologias.length === 0) {
      return [];
    }

    const filas = await this.db
      .select()
      .from(plantillasTest)
      .where(and(eq(plantillasTest.activa, true), arrayOverlaps(plantillasTest.tecnologias, [...tecnologias])))
      .orderBy(asc(plantillasTest.titulo));

    return cargarPlantillas(this.db, filas);
  }

  async buscarPorId(id: string): Promise<PlantillaTest | null> {
    const filas = await this.db.select().from(plantillasTest).where(eq(plantillasTest.id, id));
    const [plantilla] = await cargarPlantillas(this.db, filas);

    return plantilla ?? null;
  }

  async agregar(plantilla: PlantillaTest): Promise<void> {
    await this.db.transaction((tx) => insertar(tx, plantilla));
  }

  async modificar(id: string, cambio: (plantilla: PlantillaTest, otras: readonly PlantillaTest[]) => void): Promise<PlantillaTest | null> {
    return this.db.transaction(async (tx) => {
      const familia = await bloquearFamilia(tx, id);
      const plantilla = familia.find((version) => version.id === id);

      if (!plantilla) {
        return null;
      }

      const otras = familia.filter((version) => version !== plantilla);
      const preguntasAntes = plantilla.datos.preguntas;
      cambio(plantilla, otras);

      // The others first: the partial unique index must never see two active versions.
      for (const version of [...otras, plantilla]) {
        await tx.update(plantillasTest).set(columnasDe(version)).where(eq(plantillasTest.id, version.id));
      }

      // Only an edit replaces the questions. A change of state leaves them alone: answers will point to them.
      if (plantilla.datos.preguntas !== preguntasAntes) {
        await tx.delete(preguntas).where(eq(preguntas.plantillaId, id));
        await insertarPreguntas(tx, plantilla);
      }

      return plantilla;
    });
  }

  async derivar(id: string, cambio: (origen: PlantillaTest, familia: readonly PlantillaTest[]) => PlantillaTest): Promise<PlantillaTest | null> {
    return this.db.transaction(async (tx) => {
      const familia = await bloquearFamilia(tx, id);
      const origen = familia.find((version) => version.id === id);

      if (!origen) {
        return null;
      }

      const nueva = cambio(origen, familia);
      await insertar(tx, nueva);

      return nueva;
    });
  }

  async descartar(id: string, validar: (plantilla: PlantillaTest) => void): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const plantilla = (await bloquearFamilia(tx, id)).find((version) => version.id === id);

      if (!plantilla) {
        return false;
      }

      validar(plantilla);
      // Its questions and their options cascade.
      await tx.delete(plantillasTest).where(eq(plantillasTest.id, id));

      return true;
    });
  }
}
