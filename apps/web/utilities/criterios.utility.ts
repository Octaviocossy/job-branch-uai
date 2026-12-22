import type { CriteriosBusqueda, Modalidad, Seniority, Tecnologia } from "@/models";

/** The API reads `tecnologias` as one comma-separated query parameter. */
export function criteriosToParams({ tecnologias, modalidad, seniority }: CriteriosBusqueda): Record<string, string | undefined> {
  return { tecnologias: tecnologias.join(","), modalidad, seniority };
}

/** Form values into search criteria: an empty choice matches any. */
export function criteriosDe(tecnologias: Tecnologia[], modalidad: Modalidad | "" | null, seniority: Seniority | "" | null): CriteriosBusqueda {
  return { tecnologias, modalidad: modalidad || undefined, seniority: seniority || undefined };
}
