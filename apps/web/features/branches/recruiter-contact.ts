import type { Application, CreateApplicationInput, Recruiter } from "@/models";

/** The form always holds the contact's three fields; the ones left blank are not sent, nor a contact with none. */
export function sinContactoVacio({ recruiter, ...values }: CreateApplicationInput): CreateApplicationInput {
  const cargados = Object.entries(recruiter ?? {}).filter(([, value]) => value?.trim());

  // Without a name the schema must still see the contact, so that it asks for one.
  return cargados.length === 0 ? values : { ...values, recruiter: { name: "", ...Object.fromEntries(cargados) } };
}

/** The Recruiter contacts typed on other branches, one per email, or per name when it has none; the newest branch wins. */
export function contactosCargados(applications: Application[]): Recruiter[] {
  const porClave = new Map<string, Recruiter>();

  for (const { recruiter } of [...applications].sort((a, b) => b.appliedDate.localeCompare(a.appliedDate))) {
    if (!recruiter) {
      continue;
    }

    const clave = (recruiter.email ?? recruiter.name).trim().toLowerCase();

    if (!porClave.has(clave)) {
      porClave.set(clave, recruiter);
    }
  }

  return [...porClave.values()].sort((a, b) => a.name.localeCompare(b.name));
}
