import { z } from "zod";

/** The closed list that vacancies and alerts choose from: both sides using it is what makes a match exact. */
export const TECNOLOGIAS = [
  "React",
  "Next.js",
  "Angular",
  "Vue",
  "TypeScript",
  "JavaScript",
  "Node.js",
  "NestJS",
  "Java",
  "Spring",
  "Kotlin",
  "Swift",
  "C#",
  ".NET",
  "Python",
  "Django",
  "Spark",
  "Go",
  "PHP",
  "Ruby",
  "PostgreSQL",
  "SQL Server",
  "MySQL",
  "MongoDB",
  "Redis",
  "Docker",
  "Kubernetes",
  "AWS",
  "Azure",
  "GCP",
  "Terraform",
  "Cypress",
  "Playwright",
  "GraphQL",
] as const;

export const tecnologiaSchema = z.enum(TECNOLOGIAS);

export type Tecnologia = z.infer<typeof tecnologiaSchema>;

/** Sorted and without repeats, so two selections with the same members compare equal. */
export function normalizarTecnologias(tecnologias: readonly Tecnologia[]): Tecnologia[] {
  return [...new Set(tecnologias)].sort();
}

export const tecnologiasSchema = z.array(tecnologiaSchema).transform(normalizarTecnologias);

export const tecnologiasRequeridasSchema = z.array(tecnologiaSchema).min(1, "Elegí al menos una tecnología").transform(normalizarTecnologias);
