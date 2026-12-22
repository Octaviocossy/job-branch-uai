import type { BranchAuditAction, BranchAuditReportItem, SessionAuditAction } from "@/models";
import { formatearDia } from "@/utilities/date.utility";

export const ACCIONES_DE_RAMA: Record<BranchAuditAction, string> = {
  BRANCH_CREATED: "Rama creada",
  BRANCH_APPLIED: "Postulación a una vacante",
  CANDIDATE_ADDED: "Candidato agregado",
  BRANCH_CLONED: "Rama clonada",
  HITO_ADDED: "Hito registrado",
  FEEDBACK_ADDED: "Feedback cargado",
  EVALUATION_HITO_ADDED: "Movimiento de una evaluación",
  BRANCH_REASSIGNED: "Responsable reasignado",
  BRANCH_ARCHIVED: "Rama archivada",
  BRANCH_REACTIVATED: "Rama reactivada",
};

export const ACCIONES_DE_ACCESO: Record<SessionAuditAction, string> = {
  LOGIN: "Inicio de sesión",
  LOGOUT: "Cierre de sesión",
  LOGIN_FAILED: "Intento fallido",
};

const CAMPOS: Record<string, string> = {
  usuarioId: "Postulante",
  recruiterUsuarioId: "Recruiter responsable",
  vacanteId: "Vacante",
  cvVersionId: "Versión de CV",
  status: "Estado",
  archived: "Archivada",
  appliedDate: "Fecha de postulación",
  lastUpdated: "Última actualización",
  techStack: "Tecnologías",
  location: "Ubicación",
  source: "Origen",
  feedbackCreated: "Feedback cargado",
};

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

function texto(valor: unknown): string {
  if (valor === null || valor === undefined || valor === "") return "—";
  if (typeof valor === "boolean") return valor ? "Sí" : "No";
  if (Array.isArray(valor)) return valor.length > 0 ? valor.join(", ") : "—";

  return FECHA.test(String(valor)) ? formatearDia(String(valor)) : String(valor);
}

export interface Cambio {
  campo: string;
  antes: string;
  despues: string;
  cambio: boolean;
}

/** Each audited field with its original value and the one it was left with. The first records held only the fields that changed. */
export function cambiosDe({ before, after }: Pick<BranchAuditReportItem, "before" | "after">): Cambio[] {
  return Object.entries(CAMPOS)
    .filter(([clave]) => (before && clave in before) || (after && clave in after))
    .map(([clave, campo]) => {
      const antes = before ? texto(before[clave]) : "—";
      const despues = after && clave in after ? texto(after[clave]) : antes;

      return { campo, antes, despues, cambio: antes !== despues };
    });
}

/** The changed fields in one line, as the report's table and its file show them. */
export function resumenDe(item: Pick<BranchAuditReportItem, "before" | "after">): string {
  const cambios = cambiosDe(item).filter(({ cambio }) => cambio);

  if (!item.before) return cambios.map(({ campo, despues }) => `${campo}: ${despues}`).join(" · ");

  return cambios.map(({ campo, antes, despues }) => `${campo}: ${antes} → ${despues}`).join(" · ") || "Sin cambios en los datos de la rama";
}
