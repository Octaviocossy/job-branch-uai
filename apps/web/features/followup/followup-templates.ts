import type { FollowupContacto } from "@/models";

export interface PlantillaFollowup {
  id: "seguimiento" | "entrevista" | "demorado";
  label: string;
  subject: string;
  body: string;
}

export interface DatosPlantilla {
  nombre: string;
  rol: string;
  empresa: string;
  firmante: string;
}

/** By whom one writes to. To a candidate they speak as the Recruiter; to a recruiter, as the candidate. */
export const PLANTILLAS_FOLLOWUP: Record<FollowupContacto["rol"], readonly [PlantillaFollowup, ...PlantillaFollowup[]]> = {
  postulante: [
    {
      id: "seguimiento",
      label: "Seguimiento",
      subject: "Tu postulación a [ROL] en [EMPRESA]",
      body: "Hola [NOMBRE],\n\nTe escribo para contarte que tu postulación para el puesto de [ROL] en [EMPRESA] sigue en curso. Apenas haya novedades sobre los próximos pasos, te las comparto.\n\nAnte cualquier duda, quedo a disposición.\n\nSaludos,\n[TU NOMBRE]",
    },
    {
      id: "entrevista",
      label: "Después de la entrevista técnica",
      subject: "Tu entrevista técnica — [ROL]",
      body: "Hola [NOMBRE],\n\nGracias por el tiempo que le dedicaste a la entrevista técnica para el puesto de [ROL] en [EMPRESA]. Todavía estamos evaluando los resultados y te voy a avisar apenas haya una definición.\n\nSaludos,\n[TU NOMBRE]",
    },
    {
      id: "demorado",
      label: "Proceso demorado",
      subject: "Novedades sobre el proceso de [ROL]",
      body: "Hola [NOMBRE],\n\nTe pido disculpas por la demora: el proceso para el puesto de [ROL] en [EMPRESA] está llevando más tiempo del previsto. Tu postulación sigue vigente; contame si querés continuar.\n\nSaludos,\n[TU NOMBRE]",
    },
  ],
  recruiter: [
    {
      id: "seguimiento",
      label: "Seguimiento",
      subject: "Re: Proceso de selección — [ROL]",
      body: "Hola [NOMBRE],\n\nEspero que estés muy bien. Me comunico para hacer un seguimiento sobre el proceso de selección para el puesto de [ROL] en [EMPRESA].\n\nQuedo atento/a a cualquier novedad. Muchas gracias por tu tiempo.\n\nSaludos,\n[TU NOMBRE]",
    },
    {
      id: "entrevista",
      label: "Después de la entrevista técnica",
      subject: "Seguimiento entrevista técnica — [ROL]",
      body: "Hola [NOMBRE],\n\nFue un placer participar de la entrevista técnica para el puesto de [ROL]. Quería escribirte para reiterar mi interés en la posición y consultar si hay novedades sobre los próximos pasos del proceso.\n\nQuedo a disposición.\n\nSaludos,\n[TU NOMBRE]",
    },
    {
      id: "demorado",
      label: "Proceso demorado",
      subject: "Consulta final — [ROL] en [EMPRESA]",
      body: "Hola [NOMBRE],\n\nEntiendo que los procesos de selección pueden llevar tiempo. Me gustaría saber si continúa abierta la búsqueda para el puesto de [ROL] o si se tomó una decisión.\n\nAgradezco tu respuesta.\n\nSaludos,\n[TU NOMBRE]",
    },
  ],
};

/** Fills every occurrence in a single pass, so a value is never read as another placeholder. */
export function completarPlantilla(texto: string, { nombre, rol, empresa, firmante }: DatosPlantilla): string {
  const valores: Record<string, string> = { "[NOMBRE]": nombre, "[ROL]": rol, "[EMPRESA]": empresa, "[TU NOMBRE]": firmante };

  return texto.replace(/\[(NOMBRE|ROL|EMPRESA|TU NOMBRE)\]/g, (marca) => valores[marca] ?? marca);
}
