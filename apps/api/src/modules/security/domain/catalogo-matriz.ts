import { Formulario } from "./formulario";
import { Modulo } from "./modulo";

/**
 * Seed catalog of the permission matrix (pure data). `SincronizarMatrizUseCase` writes it to the
 * database at boot and in the seed script; the role factories read it to define each role's default
 * roots. The ids below are permanent: they are how a sync recognises a row it already wrote, so
 * never change one and never reuse one for another row.
 *
 * Acciones are keyed by `codigoAccion`. There is one per protected endpoint (invariant 10); only
 * register, login and health are public.
 */

/** A use case of the spec, e.g. `CU-02`. */
export type CasoDeUso = `CU-${number}`;

export interface GrupoDefinicion {
  id: string;
  nombre: string;
  descripcion: string;
  padreId: string | null;
}

export interface AccionDefinicion {
  codigoAccion: string;
  nombre: string;
  formularioId: string;
  /** Id of the default group the Accion is first seeded under; a later move by an Administrador survives a re-sync. */
  grupoPorDefecto: string;
  /** The use cases the Accion traces to; empty when the spec has none for it (chat and backups). */
  cu: readonly CasoDeUso[];
}

// Modulos: the web sections.
const modulosPorClave = {
  CUENTA: new Modulo("57d02c74-e206-46f7-b002-16b895f66627", "Cuenta"),
  PIPELINE: new Modulo("e405c7fe-07df-41bf-9936-39caf0e6beac", "Pipeline"),
  PERFILES: new Modulo("f640464b-55ff-4059-a0f7-f3843f5884cc", "Perfiles CV"),
  ANALITICA: new Modulo("1001938c-52b5-49c3-a061-dd62947a965b", "Analítica"),
  SEGUIMIENTO: new Modulo("ccc8558d-63db-4bca-82f5-42f15d8312f9", "Seguimiento"),
  PUBLICACIONES: new Modulo("96c10590-84cf-4ecb-93dd-1be11cb4db86", "Publicaciones"),
  ALERTAS: new Modulo("65f83945-8a21-4b27-a7a2-1821aad4b09d", "Alertas"),
  NOTIFICACIONES: new Modulo("802c26cf-0a99-4d88-bbae-780c017c40da", "Notificaciones"),
  ADMINISTRACION: new Modulo("2ba23030-23da-4bca-a5db-39c1fcded489", "Administración"),
  EVALUACIONES: new Modulo("f044b0af-83de-4096-9e4c-8481e02da854", "Evaluaciones y tests"),
};

// Formularios: a screen or form of a Modulo.
const formulariosPorClave = {
  SESION: new Formulario("cb1369b0-9ff2-4ef8-84f8-f1228bdb88dc", "Sesión", modulosPorClave.CUENTA.id),
  MIS_PERMISOS: new Formulario("2fe090f9-c46c-4f3e-b15e-067a7bb5f648", "Mis permisos", modulosPorClave.CUENTA.id),
  TABLERO: new Formulario("44d58bd3-ba12-4d93-aefa-cd730033ffbc", "Tablero", modulosPorClave.PIPELINE.id),
  NUEVA_RAMA: new Formulario("0993a76a-0ca8-434b-a9df-e3f9b7c2e3a3", "Nueva rama", modulosPorClave.PIPELINE.id),
  DETALLE_RAMA: new Formulario("e531e9e6-ccd5-46ab-a6c9-881f3b8d471d", "Detalle de rama", modulosPorClave.PIPELINE.id),
  REPOSITORIO_PERFILES: new Formulario("fe9ff9ee-5327-4654-82f6-5687e189dff7", "Repositorio de perfiles", modulosPorClave.PERFILES.id),
  NUEVA_VERSION: new Formulario("f5ff82a3-1648-4842-8d28-4165bebe7068", "Nueva versión", modulosPorClave.PERFILES.id),
  PANEL_ANALITICA: new Formulario("5404edb2-bcfe-4538-bebf-619981607187", "Panel de analítica", modulosPorClave.ANALITICA.id),
  FOLLOWUP: new Formulario("2663b3d6-f85d-44f5-a1f6-2fb08129c3ca", "Follow-up", modulosPorClave.SEGUIMIENTO.id),
  MIS_PUBLICACIONES: new Formulario("66f18418-56a2-442a-8d8f-89c9d11d0328", "Mis publicaciones", modulosPorClave.PUBLICACIONES.id),
  FORMULARIO_VACANTE: new Formulario("1308b06f-d75b-4d5d-9371-7a3f7c4ad309", "Formulario de vacante", modulosPorClave.PUBLICACIONES.id),
  DETALLE_VACANTE: new Formulario("23b7f1c2-3cab-471a-b8dc-73d9b4c9e13c", "Detalle de vacante", modulosPorClave.PUBLICACIONES.id),
  VACANTES: new Formulario("242d527b-7696-43dc-80f9-b2c2cb44171d", "Vacantes", modulosPorClave.PUBLICACIONES.id),
  CANDIDATOS: new Formulario("5b0a4e0e-3d5b-4f0f-9a51-6f0b8f3a7c21", "Candidatos", modulosPorClave.PUBLICACIONES.id),
  MIS_ALERTAS: new Formulario("e56d21b0-be46-40cc-b00c-b3724193dbe0", "Mis alertas", modulosPorClave.ALERTAS.id),
  CENTRO_NOTIFICACIONES: new Formulario("9ea0d239-df09-435d-8500-4c92add34ec1", "Centro de notificaciones", modulosPorClave.NOTIFICACIONES.id),
  PREFERENCIAS_NOTIFICACION: new Formulario("ace5a4f0-e54b-4b05-8d4c-0ecd6e8ced89", "Preferencias de notificación", modulosPorClave.NOTIFICACIONES.id),
  MATRIZ_PERMISOS: new Formulario("64e43109-41d0-4e09-82fd-436f9d4516ec", "Matriz de permisos", modulosPorClave.ADMINISTRACION.id),
  USUARIOS: new Formulario("461c9ef2-a8d6-4f39-b4d6-e7b8a546be3f", "Usuarios", modulosPorClave.ADMINISTRACION.id),
  RESPALDOS: new Formulario("e08a649d-489b-4904-a3b1-d33493b85f2f", "Respaldos", modulosPorClave.ADMINISTRACION.id),
  MIS_DATOS: new Formulario("27d00415-96c6-4724-8f23-db1ac0d70e0a", "Mis datos", modulosPorClave.CUENTA.id),
  RAMAS_ADMIN: new Formulario("0ea5efba-1228-4f45-aedb-5f0bb2ab14b5", "Ramas", modulosPorClave.ADMINISTRACION.id),
  REPORTES_AUDITORIA: new Formulario("6f3d2f0b-8f52-4f6e-9a35-1c7b0f4f2ad9", "Reportes de auditoría", modulosPorClave.ADMINISTRACION.id),
  BANCO_TESTS: new Formulario("e6b7a6c2-b9ba-4e75-a3fe-054302df5eeb", "Banco de tests", modulosPorClave.EVALUACIONES.id),
  EDITOR_PLANTILLA: new Formulario("5b9f77ee-2532-43dd-91d1-54869d1ba957", "Editor de plantilla", modulosPorClave.EVALUACIONES.id),
  EVALUACIONES: new Formulario("99f94782-3227-497b-bdfe-3198e3ac54ae", "Evaluaciones", modulosPorClave.EVALUACIONES.id),
  ASIGNAR_EVALUACION: new Formulario("720d67e5-ceb1-4775-aefd-18a93538c5ef", "Asignar evaluación", modulosPorClave.EVALUACIONES.id),
  RENDIR_EVALUACION: new Formulario("239ff648-ebf2-4331-98fb-d031d5070758", "Rendir evaluación", modulosPorClave.EVALUACIONES.id),
  CORRECCION_EVALUACION: new Formulario("40f29dc5-f5e4-4450-a1be-85e7a709b891", "Corrección de evaluación", modulosPorClave.EVALUACIONES.id),
  RESULTADO_EVALUACION: new Formulario("3c9f763f-3c28-4d6a-a908-f91760369707", "Resultado de evaluación", modulosPorClave.EVALUACIONES.id),
};

export const MODULOS: readonly Modulo[] = Object.values(modulosPorClave);

export const FORMULARIOS: readonly Formulario[] = Object.values(formulariosPorClave);

const PIPELINE_ID = "ad253ccd-56be-49d1-a9b2-f2eb40dfc02b";

/**
 * Default groups. They are shared and each has at most one parent, so a role's default is a set of
 * these as roots (invariant 12), keyed by the symbolic names the factories use.
 */
export const GRUPOS = {
  CUENTA: { id: "3ac37d78-71f1-4007-98a0-2720c35c7bdf", nombre: "Cuenta", descripcion: "Sesión y permisos propios (CU-14)", padreId: null },
  PIPELINE: { id: PIPELINE_ID, nombre: "Pipeline", descripcion: "Gestión de ramas de aplicación (CU-02, CU-06–CU-09)", padreId: null },
  PIPELINE_TABLERO: { id: "0d8b0f29-0611-43fe-8f49-434c0ce4dcc9", nombre: "Tablero", descripcion: "CU-06", padreId: PIPELINE_ID },
  PIPELINE_CREAR: { id: "83119203-88f1-479c-8c36-dbbb51d3aa4a", nombre: "Crear rama", descripcion: "CU-02", padreId: PIPELINE_ID },
  PIPELINE_CLONAR: { id: "8fcd1205-d917-4e0f-b627-74b64805af48", nombre: "Clonar rama", descripcion: "CU-07", padreId: PIPELINE_ID },
  PIPELINE_HITOS: { id: "73f661dc-d2aa-4960-85c8-a332e591bb69", nombre: "Hitos y feedback", descripcion: "CU-08", padreId: PIPELINE_ID },
  PIPELINE_ARCHIVAR: { id: "f7879bb9-3eab-4300-8794-6407e3c84de5", nombre: "Archivar rama", descripcion: "CU-09", padreId: PIPELINE_ID },
  // Under Pipeline so every Persona that already holds that root gets the chat.
  PIPELINE_CHAT: { id: "8f35393c-2f72-4b12-81c3-13b511464e90", nombre: "Mensajes", descripcion: "Chat de una rama de aplicación", padreId: PIPELINE_ID },
  PIPELINE_AUDITORIA: { id: "a6a06bd2-3f8f-4f0d-a9a0-ae0e62f9d3e1", nombre: "Auditoría", descripcion: "Historial de auditoría de ramas y chat", padreId: PIPELINE_ID },
  // Under Pipeline too: both parties of a branch read its evaluations.
  PIPELINE_EVALUACIONES: {
    id: "fc9ad591-9ec8-4bd0-b971-2319020f4bcc",
    nombre: "Evaluaciones",
    descripcion: "Evaluaciones de una rama de aplicación (CU-22–CU-24)",
    padreId: PIPELINE_ID,
  },
  PERFILES: { id: "2ca7ffcb-a3c5-416a-975b-1639f66e7fd2", nombre: "Perfiles CV", descripcion: "CU-16", padreId: null },
  ANALITICA: { id: "8bc531b5-160d-48e2-96c6-9ffe202a2d8d", nombre: "Analítica", descripcion: "CU-10, CU-11", padreId: null },
  SEGUIMIENTO: { id: "90c270d4-827c-40f2-8641-bc4de0bfb298", nombre: "Seguimiento", descripcion: "CU-13", padreId: null },
  PUBLICACIONES: { id: "280e7c15-7797-4d33-9af7-f1cb3e2d34d4", nombre: "Publicaciones", descripcion: "Vacantes propias de un Recruiter (CU-26)", padreId: null },
  CONSULTA_VACANTES: { id: "836c36d9-8d6d-4f85-9240-faa266b17a4b", nombre: "Consulta de vacantes", descripcion: "Detalle de una vacante publicada (CU-26, CU-29)", padreId: null },
  POSTULACION: { id: "903c4ad2-9ecc-4a57-902e-304f0eabad22", nombre: "Postulación", descripcion: "Búsqueda de vacantes publicadas y postulación (CU-02)", padreId: null },
  ALERTAS: { id: "6bbaa340-1ba5-4e39-b0b1-76428cfa751e", nombre: "Alertas", descripcion: "CU-27", padreId: null },
  NOTIFICACIONES: { id: "155fd3a1-730e-40cc-b190-b34c6a796c00", nombre: "Notificaciones", descripcion: "CU-29, CU-30", padreId: null },
  ADMIN_PERMISOS: { id: "39103bbc-c87a-4f84-bf0d-a555df7764d3", nombre: "Administración de permisos", descripcion: "CU-15", padreId: null },
  ADMIN_USUARIOS: { id: "198429e6-de1e-4cc8-8edb-2cc12dcc6f3a", nombre: "Administración de usuarios", descripcion: "Administración de ListaUsuarios (CU-15)", padreId: null },
  ADMIN_RESPALDOS: { id: "f2d1ae9a-a045-496d-b57e-074546e70534", nombre: "Administración de respaldos", descripcion: "Copia y restauración de la base de datos", padreId: null },
  CONTACTO: { id: "d4105d16-7615-4a01-b3ee-5a6bd0dda3bd", nombre: "Datos de contacto", descripcion: "Contacto propio de un Recruiter (CU-12)", padreId: null },
  ADMIN_RAMAS: { id: "cf30bf87-b5e9-4ab9-8c08-9ec92c860eb8", nombre: "Administración de ramas", descripcion: "Reasignación y reactivación (CU-09, CU-12)", padreId: null },
  ADMIN_AUDITORIA: {
    id: "b0c1a7de-5c4e-4a53-9d0e-2f1f6a9c7b18",
    nombre: "Reportes de auditoría",
    descripcion: "Trazabilidad de ramas e inicios y cierres de sesión",
    padreId: null,
  },
  EVALUACIONES: {
    id: "a7774703-cf9a-4d44-bebc-05e9168df97a",
    nombre: "Evaluaciones técnicas",
    descripcion: "Banco de tests, asignación y corrección (CU-21, CU-22, CU-24)",
    padreId: null,
  },
  // A root of its own: only Postulantes take a test.
  RENDICION: { id: "fae5c6d8-3c8e-4808-9597-6e153ba10034", nombre: "Rendición de evaluaciones", descripcion: "Rendir un test asignado (CU-23)", padreId: null },
} satisfies Record<string, GrupoDefinicion>;

/** One Accion per protected endpoint, 97 in all. */
export const ACCIONES: readonly AccionDefinicion[] = [
  { codigoAccion: "auth.me", nombre: "Ver perfil propio", formularioId: formulariosPorClave.SESION.id, grupoPorDefecto: GRUPOS.CUENTA.id, cu: ["CU-14"] },
  { codigoAccion: "auth.logout", nombre: "Cerrar sesión", formularioId: formulariosPorClave.SESION.id, grupoPorDefecto: GRUPOS.CUENTA.id, cu: ["CU-14"] },
  { codigoAccion: "security.viewMatrix", nombre: "Ver mis permisos", formularioId: formulariosPorClave.MIS_PERMISOS.id, grupoPorDefecto: GRUPOS.CUENTA.id, cu: ["CU-15"] },
  { codigoAccion: "branch.list", nombre: "Listar ramas", formularioId: formulariosPorClave.TABLERO.id, grupoPorDefecto: GRUPOS.PIPELINE_TABLERO.id, cu: ["CU-06"] },
  { codigoAccion: "branch.view", nombre: "Ver rama", formularioId: formulariosPorClave.DETALLE_RAMA.id, grupoPorDefecto: GRUPOS.PIPELINE_TABLERO.id, cu: ["CU-06"] },
  {
    codigoAccion: "branch.create",
    nombre: "Crear rama",
    formularioId: formulariosPorClave.NUEVA_RAMA.id,
    grupoPorDefecto: GRUPOS.PIPELINE_CREAR.id,
    cu: ["CU-02", "CU-12"], // CU-12: the recruiter contact travels with the new branch
  },
  { codigoAccion: "branch.clone", nombre: "Clonar rama", formularioId: formulariosPorClave.DETALLE_RAMA.id, grupoPorDefecto: GRUPOS.PIPELINE_CLONAR.id, cu: ["CU-07"] },
  { codigoAccion: "branch.addHito", nombre: "Registrar hito", formularioId: formulariosPorClave.DETALLE_RAMA.id, grupoPorDefecto: GRUPOS.PIPELINE_HITOS.id, cu: ["CU-08"] },
  { codigoAccion: "branch.addFeedback", nombre: "Registrar feedback", formularioId: formulariosPorClave.DETALLE_RAMA.id, grupoPorDefecto: GRUPOS.PIPELINE_HITOS.id, cu: ["CU-08"] },
  // Both roles hold it: which branch each one reads the Feedback of is invariant 26, not the matrix.
  { codigoAccion: "branch.viewFeedback", nombre: "Ver feedback", formularioId: formulariosPorClave.DETALLE_RAMA.id, grupoPorDefecto: GRUPOS.PIPELINE_HITOS.id, cu: ["CU-08"] },
  { codigoAccion: "branch.archive", nombre: "Archivar rama", formularioId: formulariosPorClave.DETALLE_RAMA.id, grupoPorDefecto: GRUPOS.PIPELINE_ARCHIVAR.id, cu: ["CU-09"] },
  // In a root that only Recruiters hold: a Postulante opens their CV from their own versions.
  { codigoAccion: "branch.viewCv", nombre: "Ver CV de la rama", formularioId: formulariosPorClave.DETALLE_RAMA.id, grupoPorDefecto: GRUPOS.PUBLICACIONES.id, cu: ["CU-16"] },
  { codigoAccion: "chat.list", nombre: "Ver mensajes", formularioId: formulariosPorClave.DETALLE_RAMA.id, grupoPorDefecto: GRUPOS.PIPELINE_CHAT.id, cu: [] },
  { codigoAccion: "chat.send", nombre: "Enviar mensaje", formularioId: formulariosPorClave.DETALLE_RAMA.id, grupoPorDefecto: GRUPOS.PIPELINE_CHAT.id, cu: [] },
  { codigoAccion: "chat.viewAttachment", nombre: "Ver adjunto del chat", formularioId: formulariosPorClave.DETALLE_RAMA.id, grupoPorDefecto: GRUPOS.PIPELINE_CHAT.id, cu: [] },
  { codigoAccion: "audit.viewBranch", nombre: "Ver auditoría de ramas", formularioId: formulariosPorClave.DETALLE_RAMA.id, grupoPorDefecto: GRUPOS.PIPELINE_AUDITORIA.id, cu: [] },
  { codigoAccion: "audit.viewChat", nombre: "Ver auditoría del chat", formularioId: formulariosPorClave.DETALLE_RAMA.id, grupoPorDefecto: GRUPOS.PIPELINE_AUDITORIA.id, cu: [] },
  { codigoAccion: "cv.list", nombre: "Listar versiones de CV", formularioId: formulariosPorClave.REPOSITORIO_PERFILES.id, grupoPorDefecto: GRUPOS.PERFILES.id, cu: ["CU-16"] },
  { codigoAccion: "cv.create", nombre: "Crear versión de CV", formularioId: formulariosPorClave.NUEVA_VERSION.id, grupoPorDefecto: GRUPOS.PERFILES.id, cu: ["CU-16"] },
  { codigoAccion: "cv.upload", nombre: "Subir archivo de CV", formularioId: formulariosPorClave.REPOSITORIO_PERFILES.id, grupoPorDefecto: GRUPOS.PERFILES.id, cu: ["CU-16"] },
  {
    codigoAccion: "cv.setOutput",
    nombre: "Definir perfil de salida",
    formularioId: formulariosPorClave.REPOSITORIO_PERFILES.id,
    grupoPorDefecto: GRUPOS.PERFILES.id,
    cu: ["CU-16"],
  },
  {
    codigoAccion: "cv.setSnapshotVacante",
    nombre: "Asociar vacante a una versión de CV",
    formularioId: formulariosPorClave.REPOSITORIO_PERFILES.id,
    grupoPorDefecto: GRUPOS.PERFILES.id,
    cu: ["CU-16"],
  },
  { codigoAccion: "cv.archive", nombre: "Archivar versión de CV", formularioId: formulariosPorClave.REPOSITORIO_PERFILES.id, grupoPorDefecto: GRUPOS.PERFILES.id, cu: ["CU-16"] },
  { codigoAccion: "cv.update", nombre: "Editar versión de CV", formularioId: formulariosPorClave.REPOSITORIO_PERFILES.id, grupoPorDefecto: GRUPOS.PERFILES.id, cu: ["CU-16"] },
  {
    codigoAccion: "cv.unarchive",
    nombre: "Desarchivar versión de CV",
    formularioId: formulariosPorClave.REPOSITORIO_PERFILES.id,
    grupoPorDefecto: GRUPOS.PERFILES.id,
    cu: ["CU-16"],
  },
  { codigoAccion: "cv.viewFile", nombre: "Ver archivo de CV", formularioId: formulariosPorClave.REPOSITORIO_PERFILES.id, grupoPorDefecto: GRUPOS.PERFILES.id, cu: ["CU-16"] },
  {
    codigoAccion: "analytics.overview",
    nombre: "Ver analítica",
    formularioId: formulariosPorClave.PANEL_ANALITICA.id,
    grupoPorDefecto: GRUPOS.ANALITICA.id,
    cu: ["CU-10", "CU-11"],
  },
  { codigoAccion: "followup.list", nombre: "Listar seguimientos", formularioId: formulariosPorClave.FOLLOWUP.id, grupoPorDefecto: GRUPOS.SEGUIMIENTO.id, cu: ["CU-13"] },
  { codigoAccion: "followup.resolve", nombre: "Resolver seguimiento", formularioId: formulariosPorClave.FOLLOWUP.id, grupoPorDefecto: GRUPOS.SEGUIMIENTO.id, cu: ["CU-13"] },
  {
    codigoAccion: "vacante.listOwn",
    nombre: "Listar publicaciones propias",
    formularioId: formulariosPorClave.MIS_PUBLICACIONES.id,
    grupoPorDefecto: GRUPOS.PUBLICACIONES.id,
    cu: ["CU-26"],
  },
  { codigoAccion: "vacante.create", nombre: "Crear vacante", formularioId: formulariosPorClave.FORMULARIO_VACANTE.id, grupoPorDefecto: GRUPOS.PUBLICACIONES.id, cu: ["CU-26"] },
  { codigoAccion: "vacante.update", nombre: "Editar vacante", formularioId: formulariosPorClave.FORMULARIO_VACANTE.id, grupoPorDefecto: GRUPOS.PUBLICACIONES.id, cu: ["CU-26"] },
  {
    codigoAccion: "vacante.reach",
    nombre: "Consultar alcance de una vacante",
    formularioId: formulariosPorClave.FORMULARIO_VACANTE.id,
    grupoPorDefecto: GRUPOS.PUBLICACIONES.id,
    cu: ["CU-26"],
  },
  { codigoAccion: "vacante.pause", nombre: "Pausar vacante", formularioId: formulariosPorClave.MIS_PUBLICACIONES.id, grupoPorDefecto: GRUPOS.PUBLICACIONES.id, cu: ["CU-26"] },
  { codigoAccion: "vacante.resume", nombre: "Reanudar vacante", formularioId: formulariosPorClave.MIS_PUBLICACIONES.id, grupoPorDefecto: GRUPOS.PUBLICACIONES.id, cu: ["CU-26"] },
  { codigoAccion: "vacante.renew", nombre: "Renovar vacante", formularioId: formulariosPorClave.MIS_PUBLICACIONES.id, grupoPorDefecto: GRUPOS.PUBLICACIONES.id, cu: ["CU-26"] },
  { codigoAccion: "vacante.close", nombre: "Cerrar vacante", formularioId: formulariosPorClave.MIS_PUBLICACIONES.id, grupoPorDefecto: GRUPOS.PUBLICACIONES.id, cu: ["CU-26"] },
  {
    codigoAccion: "vacante.discard",
    nombre: "Descartar borrador de vacante",
    formularioId: formulariosPorClave.MIS_PUBLICACIONES.id,
    grupoPorDefecto: GRUPOS.PUBLICACIONES.id,
    cu: ["CU-26"],
  },
  { codigoAccion: "postulante.list", nombre: "Listar postulantes", formularioId: formulariosPorClave.CANDIDATOS.id, grupoPorDefecto: GRUPOS.PUBLICACIONES.id, cu: ["CU-02"] },
  { codigoAccion: "vacante.addCandidate", nombre: "Agregar candidato", formularioId: formulariosPorClave.CANDIDATOS.id, grupoPorDefecto: GRUPOS.PUBLICACIONES.id, cu: ["CU-02"] },
  {
    codigoAccion: "vacante.view",
    nombre: "Ver vacante publicada",
    formularioId: formulariosPorClave.DETALLE_VACANTE.id,
    grupoPorDefecto: GRUPOS.CONSULTA_VACANTES.id,
    cu: ["CU-26", "CU-29"],
  },
  { codigoAccion: "vacante.list", nombre: "Listar vacantes publicadas", formularioId: formulariosPorClave.VACANTES.id, grupoPorDefecto: GRUPOS.POSTULACION.id, cu: ["CU-02"] },
  {
    codigoAccion: "vacante.apply",
    nombre: "Postularse a una vacante",
    formularioId: formulariosPorClave.DETALLE_VACANTE.id,
    grupoPorDefecto: GRUPOS.POSTULACION.id,
    cu: ["CU-02"],
  },
  { codigoAccion: "suscripcion.list", nombre: "Listar alertas", formularioId: formulariosPorClave.MIS_ALERTAS.id, grupoPorDefecto: GRUPOS.ALERTAS.id, cu: ["CU-27"] },
  { codigoAccion: "suscripcion.create", nombre: "Crear alerta", formularioId: formulariosPorClave.MIS_ALERTAS.id, grupoPorDefecto: GRUPOS.ALERTAS.id, cu: ["CU-27"] },
  {
    codigoAccion: "suscripcion.preview",
    nombre: "Consultar coincidencias de una alerta",
    formularioId: formulariosPorClave.MIS_ALERTAS.id,
    grupoPorDefecto: GRUPOS.ALERTAS.id,
    cu: ["CU-27"],
  },
  { codigoAccion: "suscripcion.update", nombre: "Editar alerta", formularioId: formulariosPorClave.MIS_ALERTAS.id, grupoPorDefecto: GRUPOS.ALERTAS.id, cu: ["CU-27"] },
  { codigoAccion: "suscripcion.delete", nombre: "Eliminar alerta", formularioId: formulariosPorClave.MIS_ALERTAS.id, grupoPorDefecto: GRUPOS.ALERTAS.id, cu: ["CU-27"] },
  { codigoAccion: "suscripcion.pause", nombre: "Pausar alerta", formularioId: formulariosPorClave.MIS_ALERTAS.id, grupoPorDefecto: GRUPOS.ALERTAS.id, cu: ["CU-27"] },
  { codigoAccion: "suscripcion.activate", nombre: "Activar alerta", formularioId: formulariosPorClave.MIS_ALERTAS.id, grupoPorDefecto: GRUPOS.ALERTAS.id, cu: ["CU-27"] },
  {
    codigoAccion: "notificacion.list",
    nombre: "Listar notificaciones",
    formularioId: formulariosPorClave.CENTRO_NOTIFICACIONES.id,
    grupoPorDefecto: GRUPOS.NOTIFICACIONES.id,
    cu: ["CU-29"],
  },
  {
    codigoAccion: "notificacion.countUnread",
    nombre: "Contar notificaciones no leídas",
    formularioId: formulariosPorClave.CENTRO_NOTIFICACIONES.id,
    grupoPorDefecto: GRUPOS.NOTIFICACIONES.id,
    cu: ["CU-29"],
  },
  {
    codigoAccion: "notificacion.open",
    nombre: "Abrir notificación",
    formularioId: formulariosPorClave.CENTRO_NOTIFICACIONES.id,
    grupoPorDefecto: GRUPOS.NOTIFICACIONES.id,
    cu: ["CU-29"],
  },
  {
    codigoAccion: "notificacion.markUnread",
    nombre: "Marcar notificación como no leída",
    formularioId: formulariosPorClave.CENTRO_NOTIFICACIONES.id,
    grupoPorDefecto: GRUPOS.NOTIFICACIONES.id,
    cu: ["CU-29"],
  },
  {
    codigoAccion: "notificacion.markAllRead",
    nombre: "Marcar todas las notificaciones como leídas",
    formularioId: formulariosPorClave.CENTRO_NOTIFICACIONES.id,
    grupoPorDefecto: GRUPOS.NOTIFICACIONES.id,
    cu: ["CU-29"],
  },
  {
    codigoAccion: "notificacion.archive",
    nombre: "Archivar notificación",
    formularioId: formulariosPorClave.CENTRO_NOTIFICACIONES.id,
    grupoPorDefecto: GRUPOS.NOTIFICACIONES.id,
    cu: ["CU-29"],
  },
  {
    codigoAccion: "preferencia.view",
    nombre: "Ver preferencias de notificación",
    formularioId: formulariosPorClave.PREFERENCIAS_NOTIFICACION.id,
    grupoPorDefecto: GRUPOS.NOTIFICACIONES.id,
    cu: ["CU-30"],
  },
  {
    codigoAccion: "preferencia.update",
    nombre: "Guardar preferencias de notificación",
    formularioId: formulariosPorClave.PREFERENCIAS_NOTIFICACION.id,
    grupoPorDefecto: GRUPOS.NOTIFICACIONES.id,
    cu: ["CU-30"],
  },
  {
    codigoAccion: "preferencia.reset",
    nombre: "Restablecer preferencias de notificación",
    formularioId: formulariosPorClave.PREFERENCIAS_NOTIFICACION.id,
    grupoPorDefecto: GRUPOS.NOTIFICACIONES.id,
    cu: ["CU-30"],
  },
  {
    codigoAccion: "security.viewCatalog",
    nombre: "Ver catálogo de acciones",
    formularioId: formulariosPorClave.MATRIZ_PERMISOS.id,
    grupoPorDefecto: GRUPOS.ADMIN_PERMISOS.id,
    cu: ["CU-15"],
  },
  {
    codigoAccion: "security.listGroups",
    nombre: "Listar grupos de permisos",
    formularioId: formulariosPorClave.MATRIZ_PERMISOS.id,
    grupoPorDefecto: GRUPOS.ADMIN_PERMISOS.id,
    cu: ["CU-15"],
  },
  {
    codigoAccion: "security.createGroup",
    nombre: "Crear grupo de permisos",
    formularioId: formulariosPorClave.MATRIZ_PERMISOS.id,
    grupoPorDefecto: GRUPOS.ADMIN_PERMISOS.id,
    cu: ["CU-15"],
  },
  {
    codigoAccion: "security.updateGroup",
    nombre: "Editar grupo de permisos",
    formularioId: formulariosPorClave.MATRIZ_PERMISOS.id,
    grupoPorDefecto: GRUPOS.ADMIN_PERMISOS.id,
    cu: ["CU-15"],
  },
  {
    codigoAccion: "security.deleteGroup",
    nombre: "Eliminar grupo de permisos",
    formularioId: formulariosPorClave.MATRIZ_PERMISOS.id,
    grupoPorDefecto: GRUPOS.ADMIN_PERMISOS.id,
    cu: ["CU-15"],
  },
  {
    codigoAccion: "security.listPersonas",
    nombre: "Listar personas",
    formularioId: formulariosPorClave.MATRIZ_PERMISOS.id,
    grupoPorDefecto: GRUPOS.ADMIN_PERMISOS.id,
    cu: ["CU-15"],
  },
  {
    codigoAccion: "security.assignRoot",
    nombre: "Asignar raíz a una persona",
    formularioId: formulariosPorClave.MATRIZ_PERMISOS.id,
    grupoPorDefecto: GRUPOS.ADMIN_PERMISOS.id,
    cu: ["CU-15"],
  },
  {
    codigoAccion: "security.removeRoot",
    nombre: "Quitar raíz de una persona",
    formularioId: formulariosPorClave.MATRIZ_PERMISOS.id,
    grupoPorDefecto: GRUPOS.ADMIN_PERMISOS.id,
    cu: ["CU-15"],
  },
  { codigoAccion: "usuario.list", nombre: "Listar usuarios", formularioId: formulariosPorClave.USUARIOS.id, grupoPorDefecto: GRUPOS.ADMIN_USUARIOS.id, cu: ["CU-15"] },
  { codigoAccion: "usuario.view", nombre: "Ver usuario", formularioId: formulariosPorClave.USUARIOS.id, grupoPorDefecto: GRUPOS.ADMIN_USUARIOS.id, cu: ["CU-15"] },
  { codigoAccion: "backup.list", nombre: "Listar respaldos", formularioId: formulariosPorClave.RESPALDOS.id, grupoPorDefecto: GRUPOS.ADMIN_RESPALDOS.id, cu: [] },
  { codigoAccion: "backup.create", nombre: "Crear respaldo", formularioId: formulariosPorClave.RESPALDOS.id, grupoPorDefecto: GRUPOS.ADMIN_RESPALDOS.id, cu: [] },
  { codigoAccion: "backup.verify", nombre: "Verificar respaldo", formularioId: formulariosPorClave.RESPALDOS.id, grupoPorDefecto: GRUPOS.ADMIN_RESPALDOS.id, cu: [] },
  { codigoAccion: "backup.restore", nombre: "Restaurar respaldo", formularioId: formulariosPorClave.RESPALDOS.id, grupoPorDefecto: GRUPOS.ADMIN_RESPALDOS.id, cu: [] },
  {
    codigoAccion: "branch.listAll",
    nombre: "Listar todas las ramas",
    formularioId: formulariosPorClave.RAMAS_ADMIN.id,
    grupoPorDefecto: GRUPOS.ADMIN_RAMAS.id,
    cu: ["CU-09", "CU-12"],
  },
  { codigoAccion: "branch.reassign", nombre: "Reasignar responsable", formularioId: formulariosPorClave.RAMAS_ADMIN.id, grupoPorDefecto: GRUPOS.ADMIN_RAMAS.id, cu: ["CU-12"] },
  { codigoAccion: "branch.reactivate", nombre: "Reactivar rama", formularioId: formulariosPorClave.RAMAS_ADMIN.id, grupoPorDefecto: GRUPOS.ADMIN_RAMAS.id, cu: ["CU-09"] },
  { codigoAccion: "recruiter.list", nombre: "Listar reclutadores", formularioId: formulariosPorClave.RAMAS_ADMIN.id, grupoPorDefecto: GRUPOS.ADMIN_RAMAS.id, cu: ["CU-12"] },
  {
    codigoAccion: "auditReport.viewBranches",
    nombre: "Ver reporte de ramas",
    formularioId: formulariosPorClave.REPORTES_AUDITORIA.id,
    grupoPorDefecto: GRUPOS.ADMIN_AUDITORIA.id,
    cu: [],
  },
  {
    codigoAccion: "auditReport.viewSessions",
    nombre: "Ver reporte de accesos",
    formularioId: formulariosPorClave.REPORTES_AUDITORIA.id,
    grupoPorDefecto: GRUPOS.ADMIN_AUDITORIA.id,
    cu: [],
  },
  { codigoAccion: "persona.viewOwn", nombre: "Ver datos propios", formularioId: formulariosPorClave.MIS_DATOS.id, grupoPorDefecto: GRUPOS.CONTACTO.id, cu: ["CU-12"] },
  { codigoAccion: "persona.updateOwn", nombre: "Editar datos propios", formularioId: formulariosPorClave.MIS_DATOS.id, grupoPorDefecto: GRUPOS.CONTACTO.id, cu: ["CU-12"] },
  { codigoAccion: "plantilla.list", nombre: "Listar plantillas", formularioId: formulariosPorClave.BANCO_TESTS.id, grupoPorDefecto: GRUPOS.EVALUACIONES.id, cu: ["CU-21"] },
  { codigoAccion: "plantilla.view", nombre: "Ver plantilla", formularioId: formulariosPorClave.EDITOR_PLANTILLA.id, grupoPorDefecto: GRUPOS.EVALUACIONES.id, cu: ["CU-21"] },
  { codigoAccion: "plantilla.create", nombre: "Crear plantilla", formularioId: formulariosPorClave.EDITOR_PLANTILLA.id, grupoPorDefecto: GRUPOS.EVALUACIONES.id, cu: ["CU-21"] },
  { codigoAccion: "plantilla.update", nombre: "Editar plantilla", formularioId: formulariosPorClave.EDITOR_PLANTILLA.id, grupoPorDefecto: GRUPOS.EVALUACIONES.id, cu: ["CU-21"] },
  {
    codigoAccion: "plantilla.publish",
    nombre: "Publicar plantilla",
    formularioId: formulariosPorClave.EDITOR_PLANTILLA.id,
    grupoPorDefecto: GRUPOS.EVALUACIONES.id,
    cu: ["CU-21"],
  },
  { codigoAccion: "plantilla.derive", nombre: "Derivar versión", formularioId: formulariosPorClave.BANCO_TESTS.id, grupoPorDefecto: GRUPOS.EVALUACIONES.id, cu: ["CU-21"] },
  { codigoAccion: "plantilla.archive", nombre: "Archivar plantilla", formularioId: formulariosPorClave.BANCO_TESTS.id, grupoPorDefecto: GRUPOS.EVALUACIONES.id, cu: ["CU-21"] },
  { codigoAccion: "plantilla.discard", nombre: "Descartar borrador", formularioId: formulariosPorClave.BANCO_TESTS.id, grupoPorDefecto: GRUPOS.EVALUACIONES.id, cu: ["CU-21"] },
  {
    codigoAccion: "evaluacion.list",
    nombre: "Listar evaluaciones",
    formularioId: formulariosPorClave.EVALUACIONES.id,
    grupoPorDefecto: GRUPOS.PIPELINE_EVALUACIONES.id,
    cu: ["CU-22", "CU-23", "CU-24"],
  },
  {
    codigoAccion: "evaluacion.view",
    nombre: "Ver evaluación",
    formularioId: formulariosPorClave.EVALUACIONES.id,
    grupoPorDefecto: GRUPOS.PIPELINE_EVALUACIONES.id,
    cu: ["CU-22", "CU-23", "CU-24"],
  },
  {
    codigoAccion: "evaluacion.listPlantillas",
    nombre: "Elegir plantilla",
    formularioId: formulariosPorClave.ASIGNAR_EVALUACION.id,
    grupoPorDefecto: GRUPOS.EVALUACIONES.id,
    cu: ["CU-22"],
  },
  {
    codigoAccion: "evaluacion.assign",
    nombre: "Asignar evaluación",
    formularioId: formulariosPorClave.ASIGNAR_EVALUACION.id,
    grupoPorDefecto: GRUPOS.EVALUACIONES.id,
    cu: ["CU-22"],
  },
  {
    codigoAccion: "evaluacion.start",
    nombre: "Iniciar evaluación",
    formularioId: formulariosPorClave.RENDIR_EVALUACION.id,
    grupoPorDefecto: GRUPOS.RENDICION.id,
    cu: ["CU-23"],
  },
  {
    codigoAccion: "evaluacion.viewAttempt",
    nombre: "Ver intento",
    formularioId: formulariosPorClave.RENDIR_EVALUACION.id,
    grupoPorDefecto: GRUPOS.RENDICION.id,
    cu: ["CU-23"],
  },
  {
    codigoAccion: "evaluacion.answer",
    nombre: "Guardar respuesta",
    formularioId: formulariosPorClave.RENDIR_EVALUACION.id,
    grupoPorDefecto: GRUPOS.RENDICION.id,
    cu: ["CU-23"],
  },
  {
    codigoAccion: "evaluacion.submit",
    nombre: "Entregar evaluación",
    formularioId: formulariosPorClave.RENDIR_EVALUACION.id,
    grupoPorDefecto: GRUPOS.RENDICION.id,
    cu: ["CU-23"],
  },
  {
    codigoAccion: "evaluacion.viewCorrection",
    nombre: "Ver corrección",
    formularioId: formulariosPorClave.CORRECCION_EVALUACION.id,
    grupoPorDefecto: GRUPOS.EVALUACIONES.id,
    cu: ["CU-24"],
  },
  {
    codigoAccion: "evaluacion.correct",
    nombre: "Calificar ítem",
    formularioId: formulariosPorClave.CORRECCION_EVALUACION.id,
    grupoPorDefecto: GRUPOS.EVALUACIONES.id,
    cu: ["CU-24"],
  },
  {
    codigoAccion: "evaluacion.issueVerdict",
    nombre: "Emitir veredicto",
    formularioId: formulariosPorClave.CORRECCION_EVALUACION.id,
    grupoPorDefecto: GRUPOS.EVALUACIONES.id,
    cu: ["CU-24"],
  },
  {
    codigoAccion: "evaluacion.viewResult",
    nombre: "Ver resultado",
    formularioId: formulariosPorClave.RESULTADO_EVALUACION.id,
    grupoPorDefecto: GRUPOS.PIPELINE_EVALUACIONES.id,
    cu: ["CU-25"],
  },
];

const TODOS_LOS_GRUPOS: readonly GrupoDefinicion[] = Object.values(GRUPOS);

export function grupoPorId(id: string): GrupoDefinicion {
  const grupo = TODOS_LOS_GRUPOS.find((candidato) => candidato.id === id);

  if (!grupo) {
    throw new Error(`Unknown default group ${id}`);
  }

  return grupo;
}

export function subgruposDe(grupo: GrupoDefinicion): GrupoDefinicion[] {
  return TODOS_LOS_GRUPOS.filter((candidato) => candidato.padreId === grupo.id);
}

/** The group followed by every group below it, each parent before its children. */
export function conDescendientes(grupo: GrupoDefinicion): GrupoDefinicion[] {
  return [grupo, ...subgruposDe(grupo).flatMap(conDescendientes)];
}

/** The Acciones first seeded directly under the group. */
export function accionesPorDefectoDe(grupo: GrupoDefinicion): AccionDefinicion[] {
  return ACCIONES.filter((accion) => accion.grupoPorDefecto === grupo.id);
}
