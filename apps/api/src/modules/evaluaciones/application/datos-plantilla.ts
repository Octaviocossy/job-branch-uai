import { randomUUID } from "node:crypto";
import type { GuardarPlantillaInput, GuardarPregunta } from "@repo/models";
import type { DatosPlantilla } from "../domain/plantilla-test";
import { OpcionRespuesta, type Pregunta, PreguntaCodigo, PreguntaOpcionMultiple } from "../domain/pregunta";

/** A saved question is a new one: the request carries no id, and no answer points to a template that can be edited. */
function preguntaDesde(pregunta: GuardarPregunta): Pregunta {
  const base = { id: randomUUID(), enunciado: pregunta.enunciado, puntaje: pregunta.puntaje, tecnologia: pregunta.tecnologia };

  if (pregunta.tipo === "opcion_multiple") {
    return new PreguntaOpcionMultiple(
      base,
      pregunta.opciones.map((opcion) => new OpcionRespuesta(randomUUID(), opcion.texto, opcion.esCorrecta)),
    );
  }

  const { lenguaje, rubrica, plantillaCodigo } = pregunta;

  return new PreguntaCodigo({ ...base, lenguaje, rubrica, plantillaCodigo });
}

export function datosDesde({ titulo, descripcion, tecnologias, duracionMinutos, puntajeAprobacion, preguntas }: GuardarPlantillaInput): DatosPlantilla {
  return { titulo, descripcion: descripcion || null, tecnologias, duracionMinutos, puntajeAprobacion, preguntas: preguntas.map(preguntaDesde) };
}
