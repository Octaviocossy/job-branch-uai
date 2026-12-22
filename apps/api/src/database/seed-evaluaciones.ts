import { randomUUID } from "node:crypto";
import type { HitoDeEvaluacionTipo, Tecnologia } from "@repo/models";
import { EvaluacionTecnica } from "../modules/evaluaciones/domain/evaluacion-tecnica";
import type { RamaDeEvaluacion } from "../modules/evaluaciones/domain/evaluaciones.repository";
import { PlantillaTest } from "../modules/evaluaciones/domain/plantilla-test";
import { OpcionRespuesta, PreguntaCodigo, PreguntaOpcionMultiple } from "../modules/evaluaciones/domain/pregunta";

// What the seed builds for the technical evaluations, with the domain's own methods: an inconsistent template or a score
// nobody computed cannot be written. Nothing here touches the database, which `seed.ts` does.

const MINUTO_MS = 60_000;
const DIA_MS = 24 * 60 * MINUTO_MS;

const haceDias = (ahora: Date, dias: number) => new Date(ahora.getTime() - dias * DIA_MS);
const enDias = (ahora: Date, dias: number) => haceDias(ahora, -dias);
const despuesDe = (momento: Date, minutos: number) => new Date(momento.getTime() + minutos * MINUTO_MS);

/** `correcta` is the position of the right option among `opciones`. */
function opcionMultiple(tecnologia: Tecnologia, puntaje: number, enunciado: string, opciones: readonly string[], correcta: number): PreguntaOpcionMultiple {
  return new PreguntaOpcionMultiple(
    { id: randomUUID(), enunciado, puntaje, tecnologia },
    opciones.map((texto, posicion) => new OpcionRespuesta(randomUUID(), texto, posicion === correcta)),
  );
}

function preguntasDeReact(): PreguntaOpcionMultiple[] {
  return [
    opcionMultiple(
      "React",
      20,
      "¿Cuándo vuelve a ejecutarse un efecto declarado con useEffect(efecto, [id])?",
      ["En cada render", "Después del primer render y cada vez que cambia id", "Solo al desmontar el componente"],
      1,
    ),
    opcionMultiple(
      "React",
      20,
      "¿Para qué sirve la prop key en una lista?",
      ["Para aplicar estilos a cada elemento", "Para ordenar la lista", "Para que React identifique cada elemento entre renders"],
      2,
    ),
    opcionMultiple("React", 15, "¿Qué hace useMemo?", ["Recuerda el resultado de un cálculo entre renders", "Recuerda un componente entero", "Guarda un valor en localStorage"], 0),
    opcionMultiple(
      "React",
      15,
      "Dos componentes hermanos necesitan compartir un estado. ¿Dónde conviene declararlo?",
      ["En cada uno, sincronizado con efectos", "En una variable global del módulo", "En su ancestro común más cercano"],
      2,
    ),
    opcionMultiple(
      "TypeScript",
      15,
      "¿Qué diferencia a unknown de any?",
      ["Ninguna: son sinónimos", "unknown obliga a comprobar el tipo antes de usar el valor", "unknown solo admite objetos"],
      1,
    ),
    opcionMultiple(
      "TypeScript",
      15,
      '¿Qué produce Pick<Usuario, "id" | "email">?',
      ["Un tipo con solo las propiedades id y email", "Un tipo sin las propiedades id y email", "Una unión de los valores de id y email"],
      0,
    ),
  ];
}

function preguntasDeNode() {
  return [
    opcionMultiple(
      "Node.js",
      10,
      "¿Qué ocurre con una operación de entrada y salida asíncrona en Node.js?",
      ["Bloquea el hilo principal hasta terminar", "Se delega, y el event loop ejecuta su callback cuando termina", "Crea un hilo de JavaScript nuevo por cada operación"],
      1,
    ),
    opcionMultiple(
      "Node.js",
      10,
      "¿Qué hace Promise.all cuando una de sus promesas se rechaza?",
      ["Devuelve los resultados de las que se cumplieron", "Espera a todas y devuelve el estado de cada una", "Se rechaza con ese primer error"],
      2,
    ),
    opcionMultiple(
      "PostgreSQL",
      10,
      "¿Para qué sirve un índice B-tree?",
      ["Para acelerar búsquedas por igualdad y por rango", "Para comprimir la tabla", "Para impedir que se borren filas"],
      0,
    ),
    opcionMultiple(
      "PostgreSQL",
      10,
      "Una sentencia falla dentro de una transacción y se hace ROLLBACK. ¿Qué queda aplicado?",
      ["Las sentencias anteriores a la que falló", "Ninguno de los cambios de la transacción", "Todo, porque la sentencia se reintenta"],
      1,
    ),
    new PreguntaCodigo({
      id: randomUUID(),
      enunciado: "Escribí un middleware de Express que registre el método, la ruta, el estado y la duración en milisegundos de cada pedido.",
      puntaje: 30,
      tecnologia: "Node.js",
      lenguaje: "TypeScript",
      rubrica: [
        "10 puntos: registra recién cuando la respuesta termina (evento finish).",
        "10 puntos: informa método, ruta, estado y duración.",
        "10 puntos: llama a next() y no demora el pedido.",
      ].join("\n"),
      plantillaCodigo: "export function medirDuracion(req: Request, res: Response, next: NextFunction) {\n  // tu código\n}",
    }),
    new PreguntaCodigo({
      id: randomUUID(),
      enunciado:
        "Con las tablas usuarios(id, nombre) y pedidos(id, usuario_id, total, creado_en), escribí una consulta que devuelva los cinco usuarios que más gastaron en los últimos 30 días.",
      puntaje: 30,
      tecnologia: "PostgreSQL",
      lenguaje: "SQL",
      rubrica: [
        "10 puntos: une las dos tablas por el usuario.",
        "10 puntos: filtra los pedidos de los últimos 30 días.",
        "10 puntos: agrupa por usuario, ordena por la suma de mayor a menor y limita a cinco.",
      ].join("\n"),
      plantillaCodigo: null,
    }),
  ];
}

export interface PlantillasDemo {
  /** Version 1.0 of the React test, which its derived 1.1 archived. */
  reactAnterior: PlantillaTest;
  react: PlantillaTest;
  node: PlantillaTest;
  /** A draft that cannot be published yet. */
  docker: PlantillaTest;
}

export function plantillasDemo(ahora: Date): PlantillasDemo {
  const reactAnterior = PlantillaTest.borrador({
    titulo: "Fundamentos de React",
    descripcion: "Hooks, renderizado y los tipos de TypeScript de todos los días.",
    tecnologias: ["React", "TypeScript"],
    duracionMinutos: 30,
    puntajeAprobacion: 60,
    preguntas: preguntasDeReact(),
  });
  reactAnterior.publicar(haceDias(ahora, 60));
  const react = reactAnterior.clonarVersion([]);
  // Publishing a derived version archives the active one.
  reactAnterior.archivar();
  react.publicar(haceDias(ahora, 30));

  const node = PlantillaTest.borrador({
    titulo: "API con Node.js y PostgreSQL",
    descripcion: "Cómo funciona Node.js, consultas a PostgreSQL y dos ejercicios de código.",
    tecnologias: ["Node.js", "PostgreSQL"],
    duracionMinutos: 45,
    puntajeAprobacion: 60,
    preguntas: preguntasDeNode(),
  });
  node.publicar(haceDias(ahora, 45));

  const docker = PlantillaTest.borrador({
    titulo: "Contenedores con Docker",
    descripcion: null,
    tecnologias: ["Docker"],
    duracionMinutos: 20,
    puntajeAprobacion: 60,
    // Unfinished on purpose: publishing it shows what is still missing.
    preguntas: [opcionMultiple("Docker", 20, "¿Qué diferencia a una imagen de un contenedor?", ["El contenedor es una instancia en ejecución de la imagen"], -1)],
  });

  return { reactAnterior, react, node, docker };
}

/** Answers in the order of the questions: whether to choose the right option of a multiple-choice one, or the code. */
function rendir(evaluacion: EvaluacionTecnica, respuestas: readonly (boolean | string)[], inicio: Date, postulanteId: string): void {
  const { preguntas } = evaluacion.datos.plantilla.datos;
  evaluacion.iniciar(inicio);

  for (const [posicion, respuesta] of respuestas.entries()) {
    const pregunta = preguntas[posicion];

    if (!pregunta) {
      throw new Error(`The demo answers more questions than "${evaluacion.datos.plantilla.datos.titulo}" has`);
    }

    const contenido = typeof respuesta === "string" ? respuesta : (pregunta as PreguntaOpcionMultiple).opciones.find(({ esCorrecta }) => esCorrecta === respuesta)?.id;
    evaluacion.registrarRespuesta(pregunta.id, contenido ?? "", despuesDe(inicio, posicion + 1));
  }

  evaluacion.entregar(despuesDe(inicio, 38), postulanteId);
}

/** `posicion` is that of the code item among its template's questions. */
function calificar(evaluacion: EvaluacionTecnica, posicion: number, puntaje: number, observaciones: string, evaluadorId: string, momento: Date): void {
  const pregunta = evaluacion.datos.plantilla.datos.preguntas[posicion];
  const respuesta = evaluacion.datos.respuestas.find(({ preguntaId }) => preguntaId === pregunta?.id);

  if (!respuesta) {
    throw new Error("The demo scores a question it did not answer");
  }

  evaluacion.calificar(respuesta.id, { puntaje, observaciones, evaluadorId }, momento);
}

const MIDDLEWARE_SIN_FINISH = `export function medirDuracion(req, res, next) {
  const inicio = Date.now();
  console.log(req.method, req.url, Date.now() - inicio);
  next();
}`;

const MIDDLEWARE_SIN_ESTADO = `export function medirDuracion(req, res, next) {
  const inicio = Date.now();
  res.on("finish", () => console.log(req.method, req.originalUrl, \`\${Date.now() - inicio} ms\`));
  next();
}`;

const CONSULTA_DE_GASTO = `SELECT u.nombre, SUM(p.total) AS gastado
FROM usuarios u
JOIN pedidos p ON p.usuario_id = u.id
WHERE p.creado_en >= now() - interval '30 days'
GROUP BY u.id, u.nombre
ORDER BY gastado DESC
LIMIT 5;`;

/** One demo evaluation: whose branch and which template, how it is assigned and what happens to it afterwards. */
export interface EvaluacionDemo {
  /** The title of the Vacante of its branch. */
  puesto: "Frontend Engineer" | "Backend Engineer" | "Full Stack Developer";
  plantilla: "react" | "node";
  asignar(rama: Pick<RamaDeEvaluacion, "id" | "recruiterUsuarioId">, plantilla: PlantillaTest): EvaluacionTecnica;
  avanzar(evaluacion: EvaluacionTecnica, rama: RamaDeEvaluacion): void;
}

/** Assigned on `asignadaEl` by the branch's responsible Recruiter. */
const asignadaCon =
  (asignadaEl: Date, fechaLimite: Date): EvaluacionDemo["asignar"] =>
  (rama, plantilla) =>
    EvaluacionTecnica.asignar({ ramaId: rama.id, plantilla, recruiterUsuarioId: rama.recruiterUsuarioId, fechaLimite }, asignadaEl);

/**
 * One evaluation per state worth showing. Each instant falls after the last Hito that `seed.ts` writes on its branch,
 * and none is left `EnCurso`: its clock would run out before anyone opened it.
 */
export function evaluacionesDemo(ahora: Date): EvaluacionDemo[] {
  return [
    // Waiting to be taken: approving it raises the ROI, since its branch has no interview.
    {
      puesto: "Frontend Engineer",
      plantilla: "react",
      asignar: asignadaCon(ahora, enDias(ahora, 3)),
      avanzar: () => undefined,
    },
    // Approved, with Node.js below the cut: a measured gap. Its branch stays quiet long enough for the follow-up.
    {
      puesto: "Backend Engineer",
      plantilla: "node",
      asignar: asignadaCon(haceDias(ahora, 12), haceDias(ahora, 5)),
      avanzar: (evaluacion, rama) => {
        rendir(evaluacion, [true, false, true, true, MIDDLEWARE_SIN_FINISH, CONSULTA_DE_GASTO], haceDias(ahora, 11), rama.usuarioId);
        const corregidaEl = haceDias(ahora, 9);
        const { recruiterUsuarioId } = rama;
        calificar(evaluacion, 4, 10, "Registra antes de que la respuesta termine, así que no conoce el estado ni la duración real.", recruiterUsuarioId, corregidaEl);
        calificar(evaluacion, 5, 30, "Resuelve los tres puntos de la rúbrica.", recruiterUsuarioId, corregidaEl);
        evaluacion.emitirVeredicto(corregidaEl, recruiterUsuarioId);
      },
    },
    // Half corrected: one code item still to score before the verdict.
    {
      puesto: "Full Stack Developer",
      plantilla: "node",
      asignar: asignadaCon(haceDias(ahora, 3), enDias(ahora, 4)),
      avanzar: (evaluacion, rama) => {
        rendir(evaluacion, [true, true, true, false, MIDDLEWARE_SIN_ESTADO, CONSULTA_DE_GASTO], haceDias(ahora, 2), rama.usuarioId);
        calificar(evaluacion, 4, 20, "Espera a que la respuesta termine, pero no informa el estado.", rama.recruiterUsuarioId, haceDias(ahora, 1));
      },
    },
    // Never started by its deadline: it counts nowhere.
    {
      puesto: "Full Stack Developer",
      plantilla: "react",
      asignar: asignadaCon(haceDias(ahora, 9), haceDias(ahora, 6)),
      avanzar: (evaluacion, rama) => evaluacion.ponerAlDia(rama, ahora),
    },
  ];
}

/**
 * When each Hito of the evaluation happened. The repository records them at the time of the write, which inside the
 * seed's single transaction is the same for all, and a timeline is ordered by it.
 */
export function instantesDeSusHitos(evaluacion: EvaluacionTecnica): { tipo: HitoDeEvaluacionTipo; momento: Date }[] {
  const { fechaAsignacion, fechaEntrega, fechaVeredicto, fechaLimite } = evaluacion.datos;
  const hitos: [HitoDeEvaluacionTipo, Date | null][] = [
    ["Evaluación asignada", fechaAsignacion],
    ["Evaluación entregada", fechaEntrega],
    ["Evaluación corregida", fechaVeredicto],
    ["Evaluación vencida", evaluacion.estado === "Vencida" ? fechaLimite : null],
  ];

  return hitos.flatMap(([tipo, momento]) => (momento ? [{ tipo, momento }] : []));
}
