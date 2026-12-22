import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Bell,
  Briefcase,
  ClipboardCheck,
  ClipboardList,
  Clock,
  FileText,
  FolderKanban,
  GitBranch,
  History,
  LayoutDashboard,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Target,
  UserRound,
} from "lucide-react";

/** Every screen and the codigoAccion its data needs (decision 14). Dynamic segments use `[param]`. */
export const ROUTE_PERMISSIONS = [
  { route: "/", codigoAccion: "branch.list" },
  { route: "/branches", codigoAccion: "branch.list" },
  { route: "/branches/[id]", codigoAccion: "branch.view" },
  { route: "/analytics", codigoAccion: "analytics.overview" },
  { route: "/followup", codigoAccion: "followup.list" },
  { route: "/profiles", codigoAccion: "cv.list" },
  { route: "/publicaciones", codigoAccion: "vacante.listOwn" },
  { route: "/publicaciones/nueva", codigoAccion: "vacante.create" },
  { route: "/publicaciones/[id]/editar", codigoAccion: "vacante.update" },
  { route: "/plantillas", codigoAccion: "plantilla.list" },
  { route: "/plantillas/nueva", codigoAccion: "plantilla.create" },
  { route: "/plantillas/[id]", codigoAccion: "plantilla.view" },
  { route: "/evaluaciones", codigoAccion: "evaluacion.list" },
  { route: "/evaluaciones/[id]", codigoAccion: "evaluacion.view" },
  { route: "/evaluaciones/[id]/rendir", codigoAccion: "evaluacion.viewAttempt" },
  { route: "/evaluaciones/[id]/correccion", codigoAccion: "evaluacion.viewCorrection" },
  { route: "/evaluaciones/[id]/resultado", codigoAccion: "evaluacion.viewResult" },
  { route: "/vacantes", codigoAccion: "vacante.list" },
  { route: "/vacantes/[id]", codigoAccion: "vacante.view" },
  { route: "/alertas", codigoAccion: "suscripcion.list" },
  { route: "/notificaciones", codigoAccion: "notificacion.list" },
  { route: "/configuracion/notificaciones", codigoAccion: "preferencia.view" },
  { route: "/configuracion/datos", codigoAccion: "persona.viewOwn" },
  { route: "/admin/permisos", codigoAccion: "security.listGroups" },
  { route: "/admin/ramas", codigoAccion: "branch.listAll" },
  { route: "/admin/auditoria", codigoAccion: "auditReport.viewBranches" },
] as const;

/** Buttons and the codigoAccion each one needs. */
export const ACTION_PERMISSIONS = {
  createBranch: ["branch.create", "cv.list"], // the dialog loads the CV versions it applies with
  cloneBranch: ["branch.clone"],
  archiveBranch: ["branch.archive"],
  addHito: ["branch.addHito"],
  addFeedback: ["branch.addFeedback"],
  viewFeedback: ["branch.viewFeedback"],
  viewChat: ["chat.list"],
  sendMessage: ["chat.send"],
  viewChatAttachment: ["chat.viewAttachment"],
  createCvVersion: ["cv.create"],
  uploadCv: ["cv.upload"],
  setOutputProfile: ["cv.setOutput"],
  updateCvVersion: ["cv.update"],
  archiveCvVersion: ["cv.archive"],
  unarchiveCvVersion: ["cv.unarchive"],
  viewCvFile: ["cv.viewFile"],
  viewBranchCv: ["branch.viewCv"],
  resolveFollowup: ["followup.resolve"],
  createVacante: ["vacante.create"],
  updateVacante: ["vacante.update"],
  pauseVacante: ["vacante.pause"],
  resumeVacante: ["vacante.resume"],
  renewVacante: ["vacante.renew"],
  closeVacante: ["vacante.close"],
  discardVacante: ["vacante.discard"],
  applyToVacante: ["vacante.apply", "cv.list"], // the dialog loads the CV versions it applies with
  addCandidate: ["vacante.addCandidate", "postulante.list"], // the dialog lists the candidates it adds
  createSuscripcion: ["suscripcion.create"],
  updateSuscripcion: ["suscripcion.update"],
  pauseSuscripcion: ["suscripcion.pause"],
  activateSuscripcion: ["suscripcion.activate"],
  deleteSuscripcion: ["suscripcion.delete"],
  markAllNotificacionesRead: ["notificacion.markAllRead"],
  openNotificacion: ["notificacion.open"],
  markNotificacionUnread: ["notificacion.markUnread"],
  archiveNotificacion: ["notificacion.archive"],
  updatePreferencias: ["preferencia.update"],
  resetPreferencias: ["preferencia.reset"],
  reassignBranch: ["branch.reassign", "recruiter.list"], // the dialog lists who it can be assigned to
  reactivateBranch: ["branch.reactivate"],
  viewSessionAudit: ["auditReport.viewSessions"],
  editMisDatos: ["persona.updateOwn"],
  createPlantilla: ["plantilla.create"],
  updatePlantilla: ["plantilla.update"],
  publishPlantilla: ["plantilla.publish"],
  derivePlantilla: ["plantilla.derive"],
  archivePlantilla: ["plantilla.archive"],
  discardPlantilla: ["plantilla.discard"],
  viewEvaluaciones: ["evaluacion.list"],
  assignEvaluacion: ["evaluacion.assign", "evaluacion.listPlantillas"], // the dialog lists the templates it assigns
  takeEvaluacion: ["evaluacion.viewAttempt", "evaluacion.answer", "evaluacion.submit"],
  startEvaluacion: ["evaluacion.start", "evaluacion.viewAttempt", "evaluacion.answer", "evaluacion.submit"], // starting opens the attempt
  viewCorreccion: ["evaluacion.viewCorrection"],
  correctEvaluacion: ["evaluacion.correct"],
  issueVeredicto: ["evaluacion.issueVerdict"],
  viewResultado: ["evaluacion.viewResult"],
} as const satisfies Record<string, readonly string[]>;

export type ActionKey = keyof typeof ACTION_PERMISSIONS;

export interface NavItem {
  href: string;
  icon: LucideIcon;
  label: string;
  /** Shown at the foot of the sidebar instead of in the main list. */
  footer?: boolean;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", icon: LayoutDashboard, label: "Dashboard" },
  { href: "/branches", icon: GitBranch, label: "Ramas" },
  { href: "/vacantes", icon: Search, label: "Vacantes" },
  { href: "/evaluaciones", icon: ClipboardCheck, label: "Evaluaciones" },
  { href: "/publicaciones", icon: Briefcase, label: "Publicaciones" },
  { href: "/plantillas", icon: ClipboardList, label: "Banco de Tests" },
  { href: "/analytics", icon: BarChart3, label: "Analítica" },
  { href: "/followup", icon: Clock, label: "Follow-up" },
  { href: "/profiles", icon: FileText, label: "Perfiles CV" },
  { href: "/alertas", icon: Target, label: "Alertas" },
  { href: "/notificaciones", icon: Bell, label: "Notificaciones" },
  { href: "/admin/permisos", icon: ShieldCheck, label: "Administración" },
  // After "Administración", which is where an Administrador lands.
  { href: "/admin/ramas", icon: FolderKanban, label: "Ramas (admin)" },
  { href: "/admin/auditoria", icon: History, label: "Auditoría" },
  { href: "/configuracion/notificaciones", icon: SlidersHorizontal, label: "Configuración", footer: true },
  { href: "/configuracion/datos", icon: UserRound, label: "Mis datos", footer: true },
];

const DYNAMIC_SEGMENT = /^\[.+\]$/;

function segmentsOf(path: string): string[] {
  return path.split("/").filter(Boolean);
}

function matchesPattern(pattern: string, pathname: string): boolean {
  const patternSegments = segmentsOf(pattern);
  const pathSegments = segmentsOf(pathname);

  return patternSegments.length === pathSegments.length && patternSegments.every((segment, index) => DYNAMIC_SEGMENT.test(segment) || segment === pathSegments[index]);
}

/** The code a pathname needs, or undefined for a route outside the map. */
export function codigoParaRuta(pathname: string): string | undefined {
  const exact = ROUTE_PERMISSIONS.find(({ route }) => route === pathname);

  if (exact) {
    return exact.codigoAccion;
  }

  return ROUTE_PERMISSIONS.find(({ route }) => matchesPattern(route, pathname))?.codigoAccion;
}

/** Whether the given permisos open a route. A route outside the map opens for nobody. */
export function puedeAbrir(pathname: string, permisos: ReadonlySet<string>): boolean {
  const codigo = codigoParaRuta(pathname);

  return codigo !== undefined && permisos.has(codigo);
}

/** The first nav route the given permisos allow, or undefined. */
export function primeraRutaPermitida(permisos: ReadonlySet<string>): string | undefined {
  return NAV_ITEMS.find(({ href }) => puedeAbrir(href, permisos))?.href;
}
