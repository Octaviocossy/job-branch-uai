import type { Evaluacion } from "@/models";

/** A test assigned to Ada Lovelace (see `sessionWith`) and not started yet, as she reads it. */
export function evaluacion(overrides: Partial<Evaluacion> = {}): Evaluacion {
  return {
    id: "e1111111-1111-4111-8111-111111111111",
    ramaId: "b1111111-1111-4111-8111-111111111111",
    plantilla: {
      titulo: "React avanzado",
      version: "1.0",
      tecnologias: ["React", "TypeScript"],
      duracionMinutos: 45,
      puntajeAprobacion: 12,
      cantidadPreguntas: 2,
    },
    puesto: "Senior Frontend Engineer",
    empresa: "Mercado Libre",
    postulante: "Ada Lovelace",
    estado: "Asignada",
    fechaAsignacion: "2026-12-21T12:00:00.000Z",
    fechaLimite: "2026-12-28T18:00:00.000Z",
    fechaInicio: null,
    fechaEntrega: null,
    fechaVeredicto: null,
    puntajeMaximo: 20,
    puntajeObtenido: null,
    aprobada: null,
    puedeCorregir: false,
    ...overrides,
  };
}
