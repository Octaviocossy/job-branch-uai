# JobBranch — Manual de Usuario

> Documento académico (español): **manual de usuario** del sistema **JobBranch**. Explica, para
> una persona que usa la aplicación por primera vez, cómo registrarse, iniciar sesión y utilizar
> cada pantalla. El manual refleja la interfaz real del código (`apps/web`). Para la documentación
> técnica ver [`ARQUITECTURA.md`](./ARQUITECTURA.md) y [`README.md`](../README.md).

## Contenido

1. [Qué es JobBranch](#1-qué-es-jobbranch)
2. [Requisitos y acceso](#2-requisitos-y-acceso)
3. [Registro de cuenta](#3-registro-de-cuenta)
4. [Inicio y cierre de sesión](#4-inicio-y-cierre-de-sesión)
5. [Navegación general](#5-navegación-general)
6. [Dashboard](#6-dashboard)
7. [Ramas (pipeline de postulaciones)](#7-ramas-pipeline-de-postulaciones)
8. [Detalle de una rama](#8-detalle-de-una-rama)
9. [Perfiles CV](#9-perfiles-cv)
10. [Analítica](#10-analítica)
11. [Follow-up & Anti-Ghosting](#11-follow-up--anti-ghosting)
12. [Administración de permisos (solo Administrador)](#12-administración-de-permisos-solo-administrador)
13. [Qué ve cada rol (permisos)](#13-qué-ve-cada-rol-permisos)
14. [Estados y etiquetas](#14-estados-y-etiquetas)
15. [Preguntas frecuentes y solución de problemas](#15-preguntas-frecuentes-y-solución-de-problemas)

---

## 1. Qué es JobBranch

JobBranch es una plataforma para **gestionar tu búsqueda laboral como un pipeline de software**.
En vez de perder el seguimiento de tus postulaciones en hojas de cálculo o correo, cada proceso es
una **"rama"** que avanza por etapas, queda registrada en una línea de tiempo de hitos y produce
métricas.

Con JobBranch puedes:

- Saber **qué versión de CV enviaste** a cada empresa.
- Ver cada proceso avanzar por etapas: `Enviado → Entrevista Técnica / RRHH → Oferta | Rechazado`.
- Detectar procesos **sin respuesta** (anti-ghosting) y gestionar el seguimiento.
- Analizar **qué tecnologías te hacen avanzar o te hacen rechazar** y qué versión de CV rinde más.
- (Los **Recruiter** gestionan sus propios procesos; el **Administrador** administra permisos.)

---

## 2. Requisitos y acceso

- **Navegador** moderno (Chrome, Firefox, Edge o Safari actualizados) y conexión a internet.
- La aplicación web corre en `http://localhost:3000` (puerto `3000`) cuando se levanta en
  desarrollo; la API en el puerto `3001` debe estar activa.
- **Cuenta de demostración** (creada por el seed del proyecto):
  - Email: `demo@jobbranch.dev`
  - Contraseña: `JobBranch#2024`
  - Rol: Postulante, con datos de ejemplo (ramas, versiones de CV y recordatorios).

> Si la aplicación no carga o al iniciar sesión aparece un error, verifica con soporte técnico que
> el entorno esté levantado (ver §15).

---

## 3. Registro de cuenta

1. En la pantalla de inicio de sesión, hacé clic en **"Regístrate"** (abajo del formulario).
2. Completá:
   - **Nombre completo** — cómo querés que se te presente.
   - **Email** — será tu identificador para entrar.
   - **"Quiero usar JobBranch como"** — elegí **Postulante** (buscás trabajo) o **Recruiter**
     (gestionás procesos). *El rol se elige una sola vez y no cambia después.*
   - **Contraseña** — debe cumplir las 4 reglas, indicadas con un medidor de fortaleza:
     1. Al menos 8 caracteres.
     2. Una letra mayúscula.
     3. Una letra minúscula.
     4. Un número.

   El botón **"Crear cuenta"** se habilita solo cuando las 4 reglas se cumplen (medidor en verde).
3. Hacé clic en **"Crear cuenta"**. Si todo está bien, entrás directamente al Dashboard.

**Notas:**
- No existe pantalla de registro de **Administrador**: esa cuenta la crea el administrador del
  sistema mediante la carga inicial del proyecto (seed).
- Si el email ya está registrado, el formulario muestra el mensaje de error correspondiente.

---

## 4. Inicio y cierre de sesión

**Iniciar sesión:**

1. Entrá a `/signin` (o abrí la aplicación: te lleva ahí si no tenés sesión).
2. Ingresá **Email** y **Contraseña** (usá el ícono de ojo para mostrar u ocultar la contraseña).
3. Clic en **"Ingresar"**. Si las credenciales son correctas, entrás al Dashboard (`/`).

**Cerrar sesión:** en la barra lateral (sidebar), abajo, clic en **"Cerrar sesión"**. Tu token se
borra del navegador y la sesión se da de baja en el servidor; para volver a entrar, iniciá sesión
de nuevo.

**Importante:** si el servidor se reinicia, **todas las sesiones se cierran** y tendrás que volver
a iniciar sesión (no es un error de tu cuenta). Ver §15.

---

## 5. Navegación general

La barra lateral izquierda (sidebar) agrupa las secciones permitidas para tu rol:

| Menú | Pantalla |
|---|---|
| **Dashboard** | `/` — resumen de tu pipeline |
| **Ramas** | `/branches` — tus postulaciones |
| **Analítica** | `/analytics` — métricas y gráficos |
| **Follow-up** | `/followup` — alertas anti-ghosting |
| **Perfiles CV** | `/profiles` — versiones de tu CV |
| **Administración** | `/admin/permisos` — *solo Administrador* |

Detalles útiles del sidebar:

- El logo **JobBranch** lleva el chip **"beta"**.
- El ícono de **sol/luna** cambia entre tema claro y oscuro.
- Abajo se muestra tu avatar con tus iniciales, nombre y email, y el botón de **Cerrar sesión**.
- **Solo ves los menús que tu rol permite**: si no tenés permiso para algo, la entrada no aparece
  (el servidor además verifica cada petición, por eso un acceso directo a una URL no permitida te
  redirige a tu primera pantalla habilitada).

---

## 6. Dashboard

**Ruta:** `/` — Es tu pantalla de inicio.

Qué encontrarás:

- **Título "Dashboard"** con la fecha de hoy y el subtítulo *"Pipeline activo"*.
- **4 tarjetas de indicadores (KPI):**
  - **Procesos Activos** — ramas que no están archivadas ni en estado final.
  - **En Entrevistas** — procesos en *Entrevista Técnica* o *RRHH*.
  - **Ofertas Recibidas** — con el porcentaje de conversión.
  - **Riesgo Ghosting** — procesos con **7 o más días sin actividad**; si el número es mayor a
    cero, la tarjeta se resalta en rojo.
- **Pipeline Visual:** una grilla de 5 columnas con las etapas del pipeline. Cada columna muestra
  hasta 2 empresas (y un **"+N más"**). **Hacé clic en una etapa** para filtrar la lista de abajo;
  **"Limpiar filtro"** quita el filtro.
- **Ramas Activas:** las últimas 6 ramas con empresa, rol, badge de estado, versión de CV, tiempo
  ("hoy" / "hace N días") y, si corresponde, la etiqueta roja **"ghosting"**. Clic en una fila
  para abrir su detalle. **"Ver todas →"** lleva a `/branches`.
- **Alertas Anti-Ghosting** (solo si hay riesgo): lista cada empresa sin actividad con "N días sin
  respuesta" y el enlace **"Gestionar follow-ups →"** a `/followup`.

Esta pantalla es de solo lectura.

---

## 7. Ramas (pipeline de postulaciones)

**Ruta:** `/branches` — Cada **rama** es una postulación a un trabajo (empresa + rol + versión de
CV + estado).

### 7.1 Ver y filtrar la lista

- Arriba: contador de procesos (**"N proceso(s)"**) y el botón **"Nueva Rama"**.
- **Filtros:**
  - **Buscador** ("Buscar empresa, rol, tecnología…") — filtra por empresa, rol o stack.
  - **Estado** (desplegable) — todas las etapas más "Archivado".
  - **"Archivadas"** (botón) — alterna mostrar/ocultar las ramas archivadas (por defecto se
    ocultan).
  - **Fila de pastillas por etapa** con conteo en vivo: clic para filtrar por esa etapa.
- **Tarjetas de rama** (grilla de 2 columnas): empresa y rol, badge de estado, barra de progreso
  por etapas, ubicación, fecha de postulación, salario, chips de tecnologías (las primeras 4),
  chip de la versión de CV y — si lleva 7+ días sin respuesta — la etiqueta roja **"Nd sin resp."**.
  Al pasar el mouse aparecen dos íconos:
  - **Clonar rama** — duplica el proceso (útil para postularte a otra vacante similar).
  - **Archivar** — marca el proceso como archivado (borrado lógico; no se borra nada).

Si no hay resultados: *"No se encontraron ramas — Ajusta los filtros o crea una nueva rama"*.

### 7.2 Crear una rama

1. Clic en **"Nueva Rama"**.
2. Completá el formulario:
   - **Empresa** — nombre de la empresa.
   - **Rol** — el puesto al que te postulás.
   - **Estado** — etapa inicial (por defecto **"Enviado"**).
   - **Fecha de postulación** — día en que aplicaste.
   - **Versión de CV** — elegí una de tus versiones (de la pantalla Perfiles CV).
   - **Stack (separado por coma)** — tecnologías que pide la vacante, ej.: `React, Node, SQL`.
3. Clic en **"Crear rama"** ("Creando…" mientras procesa). La rama aparece en la lista con su
   hito inicial.

---

## 8. Detalle de una rama

**Ruta:** `/branches/[id]` — se abre desde cualquier tarjeta o fila de rama.

- **Encabezado:** enlace **"Volver a Ramas"**, empresa + badge de estado + rol, y meta con
  ubicación, salario, *"Aplicado el <fecha>"* y el enlace a la fuente (si existe).
- **Acciones (arriba a la derecha):**
  - **"Clonar"** — duplica la rama.
  - **"Archivar"** — archiva el proceso (queda deshabilitado si ya está archivado).
- **Estado del Proceso:** un stepper numerado con todas las etapas; las etapas alcanzadas muestran
  ✓ y la actual está resaltada en color. Si el estado es final (*Rechazado*), el stepper se pinta
  apagado/rojo.
- **Timeline de Hitos:** la historia completa del proceso, de arriba hacia abajo: etapa del hito,
  fecha, días transcurridos en esa etapa y la nota. Al pie: *"Última actividad hace N días"*.
- **"+ Agregar hito"** (si tenés permiso y el estado no es final): formulario con
  - **Estado** — la etapa a la que avanzás (las transiciones inválidas son rechazadas por el
    servidor).
  - **Nota (opcional)** — ej.: "Entrevista con el líder técnico".
  - **"Guardar hito"** / **"Cancelar"**.

  *En estados terminales (Oferta, Rechazado, Archivado) el formulario no se muestra: el proceso
  no avanza más.*
- **Columna derecha:**
  - **Perfil Utilizado** — la versión de CV con la que postulaste.
  - **Reclutador** — nombre, LinkedIn y email (si se cargó al crear la rama).
  - **Stack Requerido** — chips de tecnologías.
  - **Post-Mortem / Notas** — feedback registrado, si existe.
  - Chip con el **id** de la rama.

---

## 9. Perfiles CV

**Ruta:** `/profiles` — versioná tu CV y medí cuál rinde más.

- **"Nueva Versión"** (si tenés permiso): nombre (ej.: *"v4.0 — Backend Focused"*), **Foco** y
  **Tags (separados por coma)**. Clic en **"Crear versión"**.
- **Banner "Mejor rendimiento"**: destaca la versión con mayor tasa de entrevistas.
- **Tarjetas de versión** (una por versión):
  - Nombre + badges **"BEST"** (mejor rendimiento) y **"SALIDA"** (si es tu *Perfil de Salida*).
  - Fecha de creación, chip de foco y 3 estadísticas: **Aplicaciones / Entrevistas / ROI**.
  - Barra de **"Tasa de entrevistas"** y *"Usado en N aplicaciones"*.
  - Acciones:
    - **"Subir PDF"** — adjuntá el archivo (`.pdf` o `.docx`, hasta 10 MB).
    - **"Establecer como salida"** — marca esta versión como tu Perfil de Salida (solo disponible
      si la versión está en estado *disponible* o ya es *salida*; solo puede haber una salida).
    - *"Ver ramas"* es un control informativo de la tarjeta.

Si todavía no tenés versiones: *"Todavía no tenés versiones de CV. Creá la primera."*

---

## 10. Analítica

**Ruta:** `/analytics` — de solo lectura, se calcula con tus datos de pipeline.

- **4 KPI:** **Tasa de Conversión** (aplicaciones → oferta), **Llegan a Técnica**, **ROI Global**
  (entrevistas / aplicaciones) y **Gaps de Habilidades** (tecnologías a reforzar).
- **Métrica de Conversión del Pipeline:** barras por etapa con cantidad y porcentaje; al pie,
  *"Basado en N aplicaciones totales"*.
- **Fuente de Aplicaciones:** gráfico circular con leyenda (vacío: *"Sin datos de fuentes
  todavía."*).
- **Heatmap de Tecnologías:** por tecnología, barras **"Avanzó"** vs **"Fue rechazado"** — sirve
  para ver qué tecnologías te abren puertas y cuáles te hacen perder procesos (vacío: *"Sin datos
  de tecnologías todavía."*).
- **ROI por Versión de CV:** barras con el % de entrevistas por versión — contesta *"¿qué CV me
  conviene mandar?"* (vacío: *"Aún no tienes versiones de CV con aplicaciones."*).
- **Análisis de Gap de Habilidades:** chips *"skill — Nx rechazo"* (vacío: *"No se detectaron
  gaps críticos de habilidades."*).

Los gráficos se recalculan al cargar la pantalla; si cambias ramas o CVs, refrescá la página para
verlos al día.

---

## 11. Follow-up & Anti-Ghosting

**Ruta:** `/followup` — combate el "ghosting" de los reclutadores.

- **Selector de umbral:** *"Alerta a los [7 | 10 | 15] días"* — define desde cuántos días sin
  actividad un proceso se considera en alerta.
- **3 contadores de resumen** (con colores): **Ghosting** (crítico, rojo), **Follow-up**
  (recomendación, ámbar) y **Al día** (verde).
- **Tres secciones**, de más a menos urgencia:
  1. **"Ghosting crítico — Sin actividad prolongada"**
  2. **"Follow-up recomendado — Requiere seguimiento"**
  3. **"Al día — Actividad reciente"**

  Cada fila muestra: empresa, badge de estado, rol, **reclutador con enlaces de Email y
  LinkedIn**, contador de días (**"Nd"**) y:
  - **"Hecho"** — marcá el seguimiento como resuelto (el proceso deja de estar en alerta).
  - **Chevron (›)** — abre el detalle de la rama.
- **Panel "Plantillas de Follow-up"** (columna derecha): tres plantillas de correo de referencia
  (*Follow-up estándar (7 días)*, *post entrevista técnica*, *Última consulta (15+ días)*) con
  placeholders `[NOMBRE] [ROL] [EMPRESA] [TU NOMBRE]`. Son **texto de referencia** para copiar y
  pegar en tu correo: el sistema no envía correos.

**Cómo funciona (para entenderlo):** al entrar a la pantalla, el sistema revisa tus ramas activas
y calcula cuántos días pasaron desde la última actividad (último hito). Con 7+ días aparece en
*Follow-up* y con 15+ en *Ghosting* (los umbrales de la pantalla de alertas). Agregar un hito
("el proceso avanzó") reinicia ese conteo. Los recordatorios se generan **al consultar esta
pantalla**: entrá periódicamente para que estén al día.

Si no hay procesos activos: *"No hay aplicaciones activas"*.

---

## 12. Administración de permisos (solo Administrador)

**Ruta:** `/admin/permisos` — visible solo para el rol **Administrador**.

> Nota en pantalla: **"Los cambios se aplican en el próximo inicio de sesión de cada persona."**

- **Grupos de permisos:** un árbol de grupos; cada grupo muestra su nombre, descripción, los
  códigos de acción (`Accion`) que contiene y "En uso por N persona(s)".
  - **"Nuevo grupo"** — crear un grupo: Nombre, Descripción, **Grupo padre (opcional)**,
    **Subgrupos** (checkboxes) y **Acciones** (catálogo completo agrupado por Módulo → Formulario).
    *Una Acción pertenece a un solo grupo: al agregarla acá, se mueve desde su grupo actual — el
    diálogo avisa "Se moverán desde su grupo actual".*
  - **"Editar"** — mismos campos para modificar el grupo.
  - **"Eliminar"** — deshabilitado con el tooltip *"No se puede eliminar un grupo en uso por
    personas"* mientras alguna Persona lo tenga como raíz.
- **Personas:** tabla con **Usuario / Tipo / Raíces**:
  - Cada raíz se muestra como chip con **X** para quitarla (*"Una persona no puede quedar sin
    raíces"* — siempre debe conservar al menos una).
  - **"Agregar raíz"** → select *"Elegí un grupo…"* → **"Confirmar"**.

---

## 13. Qué ve cada rol (permisos)

| Sección / acción | Postulante | Recruiter | Administrador |
|---|---|---|---|
| Dashboard, Ramas (ver), Detalle de rama | ✔ | ✔ | — |
| Crear / clonar / archivar rama, agregar hito y feedback | ✔ ¹ | ✔ | — |
| Perfiles CV (crear, subir, perfil de salida) | ✔ | — | — |
| Analítica | ✔ | ✔ | — |
| Follow-up (ver / resolver) | ✔ ¹ | ✔ | — |
| Matriz de permisos (ver) | ✔ | ✔ | ✔ |
| Administración de grupos y raíces, listado de usuarios | — | — | ✔ |

¹ *Concesión provisoria:* el Postulante conserva hoy las acciones de pipeline y seguimiento
pendiente de separar el lado Recruiter.

Además: el menú lateral y los botones que no te corresponden **no se muestran**; el servidor
verifica igualmente cada petición, por lo que una URL directa a una sección no permitida te
redirige a tu primera pantalla habilitada.

---

## 14. Estados y etiquetas

**Estado de una rama (pipeline):**

| Estado | Significado | Color (badge) |
|---|---|---|
| **Enviado** | Postulación enviada, sin avance aún | azul |
| **Entrevista Técnica** | En proceso con el equipo técnico | ámbar |
| **RRHH** | En proceso con recursos humanos | celeste |
| **Oferta** | Recibiste una oferta (estado final) | verde esmeralda |
| **Rechazado** | Descartado (estado final) | rojo |
| **Archivado** | Proceso cerrado/archivado por vos (borrado lógico) | gris |

**Etiquetas y alertas:**

| Etiqueta | Significado |
|---|---|
| **"Nd sin resp."** / tag **ghosting** | 7 o más días sin actividad en una rama activa |
| **"SALIDA"** (Perfiles CV) | Esa versión es tu Perfil de Salida |
| **"BEST"** (Perfiles CV) | Versión con mejor tasa de entrevistas |
| **Ghosting / Follow-up / Al día** (seguimiento) | Urgencia según días sin respuesta (crítica / recomendada / ok) |
| Medidor de contraseña (rojo → verde) | Cumplimiento de las 4 reglas de contraseña |

---

## 15. Preguntas frecuentes y solución de problemas

**No puedo iniciar sesión / dice "credenciales inválidas"**
Verificá el email y la contraseña (mayúsculas/minúsculas). Si olvidaste la contraseña, con la
cuenta demo (`demo@jobbranch.dev` / `JobBranch#2024`) podés entrar mientras se recupera el acceso.

**"La sesión expiró" o me salta al login sin aviso**
El servidor se reinició (desarrollo con recarga automática) y **todas las sesiones se cierran por
diseño**. Volvé a iniciar sesión. Si persiste, avisá al soporte del entorno.

**La pantalla muestra "Cargando…" o un error**
El servidor (API) puede estar caído. Verificá que los servicios estén activos y que estés en la
URL correcta (`localhost:3000`). Recargá la página; si el error continúa, contactá al soporte.

**No veo una sección del menú (p. ej. Administración)**
Es normal: tu rol no tiene esos permisos. El menú solo muestra lo que tu rol puede usar.

**Agregué un hito y el estado no cambió como esperaba**
El sistema valida las transiciones: no se puede salir de un estado final (Oferta, Rechazado,
Archivado) ni saltar etapas inválidas. El mensaje del formulario indica el motivo.

**No aparecen alertas en Follow-up**
Los recordatorios se generan al consultar esa pantalla y solo para ramas **activas** (sin archivar
ni en estado final) con 7+ días desde la última actividad. Agregá un hito para "resetear" el reloj
cuando haya movimiento real, o bajá el umbral con el selector de 7/10/15 días.

**Un botón no hace nada ("Usar plantilla", "Ver ramas")**
Son controles informativos: las plantillas de follow-up son texto de referencia para copiar a tu
correo (el sistema no envía emails) y "Ver ramas" es decorativo en la tarjeta de CV.

**¿Puedo borrar una rama o un CV?**
No se borran datos: los procesos se **archivan** y las versiones de CV se archivan (borrado
lógico). Los hitos son inmutables — es tu historial de trazabilidad.

**No recuerdo qué versión de CV mandé a cada empresa**
Está en el detalle de cada rama, en la tarjeta **"Perfil Utilizado"**, y en el chip de la tarjeta
en la lista de Ramas.

---

### Referencias

- Interfaz real: `apps/web/app/` (rutas) y `apps/web/features/` (pantallas).
- Permisos de la UI: `apps/web/config/permissions.config.ts` + hook `usePermissions`.
- Requisitos y reglas de negocio: `docs/DOCUMENTACION.md` (RF01–RF16) y
  `docs/GUIA-ARQUITECTURA-JOBBRANCH.md`.
- Operación del entorno (soporte técnico): `docs/RUNBOOK.md`.
