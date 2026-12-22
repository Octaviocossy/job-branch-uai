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
12. [Vacantes](#12-vacantes)
13. [Publicaciones](#13-publicaciones)
14. [Evaluaciones técnicas](#14-evaluaciones-técnicas)
15. [Alertas](#15-alertas)
16. [Notificaciones](#16-notificaciones)
17. [Mensajes](#17-mensajes)
18. [Mis datos](#18-mis-datos)
19. [Administrar ramas (solo Administrador)](#19-administrar-ramas-solo-administrador)
20. [Administración de permisos (solo Administrador)](#20-administración-de-permisos-solo-administrador)
21. [Qué ve cada rol (permisos)](#21-qué-ve-cada-rol-permisos)
22. [Estados y etiquetas](#22-estados-y-etiquetas)
23. [Preguntas frecuentes y solución de problemas](#23-preguntas-frecuentes-y-solución-de-problemas)

---

## 1. Qué es JobBranch

JobBranch es una plataforma para **gestionar tu búsqueda laboral como un pipeline de software**.
En vez de perder el seguimiento de tus postulaciones en hojas de cálculo o correo, cada proceso es
una **"rama"** que avanza por etapas, queda registrada en una línea de tiempo de hitos y produce
métricas.

Con JobBranch puedes:

- Saber **qué versión de CV enviaste** a cada empresa.
- Ver cada proceso avanzar por etapas: `Enviado → Entrevista Técnica / RRHH → Oferta | Rechazado`.
- Buscar **vacantes publicadas**, postularte y recibir avisos de las que te interesan.
- Detectar procesos **sin respuesta** (anti-ghosting) y gestionar el seguimiento.
- Analizar **qué tecnologías te hacen avanzar o te hacen rechazar** y qué versión de CV rinde más.

Hay tres roles:

- **Postulante** — busca trabajo: se postula y sigue sus procesos.
- **Recruiter** — publica vacantes y gestiona los procesos de quienes se postulan a ellas.
- **Administrador** — administra los permisos y puede reasignar o reactivar ramas.

---

## 2. Requisitos y acceso

- **Navegador** moderno (Chrome, Firefox, Edge o Safari actualizados) y conexión a internet. Se
  puede usar desde una computadora o desde un teléfono (ver §5).
- La aplicación web corre en `http://localhost:3000` (puerto `3000`) cuando se levanta en
  desarrollo; la API en el puerto `3001` debe estar activa.
- **Cuentas de demostración** (creadas por el seed del proyecto). Todas usan la contraseña que
  define el seed en la constante `DEMO_PASSWORD` de `apps/api/src/database/seed.ts`:

  | Email | Rol | Qué trae |
  |---|---|---|
  | `demo@jobbranch.dev` | Postulante | Versiones de CV, ramas, una alerta, feedback, recordatorios y evaluaciones: una para rendir, una aprobada, una esperando corrección y una vencida |
  | `recruiter@jobbranch.dev` | Recruiter | Una vacante en cada estado, postulaciones a su cargo y una evaluación para terminar de corregir |
  | `recruiter2@jobbranch.dev` | Recruiter | Sin vacantes: sirve para probar una reasignación |
  | `demo2@jobbranch.dev` | Postulante | Un Perfil de Salida: sirve para probar "Agregar candidato" |

  El **Banco de Tests** trae además una plantilla activa de React, otra de Node.js, una versión
  archivada y un borrador de Docker sin terminar (ver §14).

  La cuenta de **Administrador** la crea el seed solo si se configuran sus datos en el entorno
  (ver [`RUNBOOK.md`](./RUNBOOK.md)).

> Si la aplicación no carga o al iniciar sesión aparece un error, verifica con soporte técnico que
> el entorno esté levantado (ver §23).

---

## 3. Registro de cuenta

1. En la pantalla de inicio de sesión, hacé clic en **"Regístrate"** (abajo del formulario).
2. Completá:
   - **Nombre completo** — cómo querés que se te presente.
   - **Email** — será tu identificador para entrar.
   - **"Quiero usar JobBranch como"** — elegí **Postulante** (buscás trabajo) o **Recruiter**
     (publicás vacantes y gestionás procesos). *El rol se elige una sola vez y no cambia después.*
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
3. Clic en **"Ingresar"**. Si las credenciales son correctas, entrás al Dashboard (`/`). El
   Administrador, que no tiene Dashboard, entra a **Administración**.

**Cerrar sesión:** en la barra lateral (sidebar), abajo, clic en **"Cerrar sesión"**. Tu token se
borra del navegador y la sesión se da de baja en el servidor; para volver a entrar, iniciá sesión
de nuevo.

**Importante:** si el servidor se reinicia, **todas las sesiones se cierran** y tendrás que volver
a iniciar sesión (no es un error de tu cuenta). Ver §23.

---

## 5. Navegación general

La barra lateral izquierda (sidebar) agrupa las secciones permitidas para tu rol:

| Menú | Pantalla | Quién la ve |
|---|---|---|
| **Dashboard** | `/` — resumen de tu pipeline | Postulante, Recruiter |
| **Ramas** | `/branches` — postulaciones | Postulante, Recruiter |
| **Vacantes** | `/vacantes` — vacantes publicadas | Postulante |
| **Evaluaciones** | `/evaluaciones` — los tests de tus procesos | Postulante, Recruiter |
| **Publicaciones** | `/publicaciones` — tus vacantes | Recruiter |
| **Banco de Tests** | `/plantillas` — plantillas de evaluación | Recruiter |
| **Analítica** | `/analytics` — métricas y gráficos | Postulante, Recruiter |
| **Follow-up** | `/followup` — alertas anti-ghosting | Postulante, Recruiter |
| **Perfiles CV** | `/profiles` — versiones de tu CV | Postulante |
| **Alertas** | `/alertas` — avisos de vacantes nuevas | Postulante |
| **Notificaciones** | `/notificaciones` — tu bandeja de avisos | Postulante, Recruiter |
| **Administración** | `/admin/permisos` — matriz de permisos | Administrador |
| **Ramas (admin)** | `/admin/ramas` — reasignar y reactivar | Administrador |
| **Auditoría** | `/admin/auditoria` — reportes de cambios y accesos | Administrador |
| **Configuración** (abajo) | `/configuracion/notificaciones` — preferencias de avisos | Postulante, Recruiter |
| **Mis datos** (abajo) | `/configuracion/datos` — tu contacto | Recruiter |

Detalles útiles del sidebar:

- El logo **JobBranch** lleva el chip **"beta"**.
- El ícono de **sol/luna** cambia entre tema claro y oscuro.
- **Notificaciones** muestra cuántas tenés sin leer (hasta "99+").
- Abajo se muestra tu avatar con tus iniciales, nombre y email, y el botón de **Cerrar sesión**.
- **Solo ves los menús que tu rol permite**: si no tenés permiso para algo, la entrada no aparece
  (el servidor además verifica cada petición, por eso un acceso directo a una URL no permitida te
  redirige a tu primera pantalla habilitada).

### En el teléfono

En una pantalla angosta (menos de 768 px) la barra lateral se reemplaza por una **barra superior**
con el logo, el contador de notificaciones sin leer (lleva a Notificaciones) y el botón **"Abrir
menú"**, que despliega el mismo menú como un panel lateral; al elegir una sección, el panel se
cierra. Las pantallas se acomodan al ancho del teléfono.

---

## 6. Dashboard

**Ruta:** `/` — Es la pantalla de inicio del Postulante y del Recruiter. El Postulante ve sus
procesos; el Recruiter, los que tiene a cargo.

Qué encontrarás:

- **Título "Dashboard"** con el subtítulo *"Pipeline activo"* y la fecha de hoy.
- **4 tarjetas de indicadores (KPI):**
  - **Procesos Activos** — ramas no archivadas.
  - **En Entrevistas** — procesos en *Entrevista Técnica* o *RRHH*.
  - **Ofertas** — con el porcentaje de conversión.
  - **Riesgo Ghosting** — ramas en las que te toca actuar y que superaron el plazo sin novedades
    (ver §11); si el número es mayor a cero, la tarjeta se resalta en rojo.
- **Pipeline Visual:** una grilla de 5 columnas con las etapas del pipeline. Cada columna muestra
  hasta 2 empresas (y un **"+N más"**). **Hacé clic en una etapa** para filtrar la lista de abajo;
  **"Limpiar filtro"** quita el filtro.
- **Ramas Activas:** 6 ramas, **ordenadas por la que más tiempo lleva esperando** (desde su último
  hito); las que ya terminaron (*Oferta* o *Rechazado*) van al final. Cada fila muestra empresa,
  rol, badge de estado, versión de CV, tiempo ("hoy" / "hace Nd") y, si corresponde, la etiqueta
  roja **"ghosting"**. Clic en una fila para abrir su detalle. **"Ver todas"** lleva a `/branches`.
- **Alertas Anti-Ghosting** (solo si hay riesgo): lista cada empresa sin actividad con "N días sin
  respuesta" y el enlace **"Gestionar follow-ups"** a `/followup`.

Esta pantalla es de solo lectura.

---

## 7. Ramas (pipeline de postulaciones)

**Ruta:** `/branches` — Cada **rama** es un proceso de selección (empresa + rol + versión de CV +
estado). Hay **dos tipos de rama**, y de eso depende quién trabaja en ella:

| | Rama **publicada** | Rama **externa** |
|---|---|---|
| De dónde sale | Una postulación a una vacante publicada en JobBranch, o un candidato que agrega el Recruiter | La carga el Postulante para seguir una búsqueda hecha fuera de JobBranch |
| Responsable | Un **Recruiter** registrado | Ninguno (solo el contacto que se haya guardado) |
| **Postulante** | La **lee**, chatea y rinde sus evaluaciones | Hace **todo**: hitos, feedback, clonar, archivar |
| **Recruiter** responsable | Registra hitos y feedback, clona, archiva, abre el CV, chatea, y asigna y corrige evaluaciones | — no la ve |
| **Administrador** | La reasigna a otro Recruiter y la reactiva si está archivada | La reactiva si está archivada |

**Privacidad:** el Recruiter nunca ve las notas ni el salario del Postulante. En los hitos, cada
parte lee sus propias observaciones y las que agregan el sistema, una asignación de responsable o
una evaluación, pero no las de la otra parte.

### 7.1 Ver y filtrar la lista

- Arriba: contador de procesos (**"N proceso(s)"**) y, para el Postulante, el botón **"Nueva
  Rama"**.
- **Filtros:**
  - **Buscador** ("Buscar empresa, rol, tecnología…") — filtra por empresa, rol o stack.
  - **Estado** (desplegable) — "Todas" o una de las 5 etapas.
  - **"Archivadas"** (botón) — muestra también las ramas archivadas (por defecto se ocultan).
  - **Fila de pastillas por etapa** con conteo en vivo: clic para filtrar por esa etapa.
  - Si llegaste desde **"Ver ramas"** de una versión de CV, un chip **"Perfil: …"** indica el
    filtro, con **"Quitar"**.
- **Tarjetas de rama:** empresa y rol (el Recruiter ve además el nombre del candidato), badge de
  estado (y **"Archivada"** si corresponde), barra de progreso, ubicación, fecha de postulación,
  salario, chips de tecnologías (las primeras 4), chip de la versión de CV y — si superó el plazo
  sin novedades — la etiqueta **"Nd sin resp."**. Si la rama te toca a vos, aparecen dos íconos:
  **Clonar rama** y **Archivar**.

Si no hay resultados: *"No se encontraron ramas"*.

### 7.2 Crear una rama externa (Postulante)

Para postularte a una vacante **publicada en JobBranch** usá **Vacantes** (§12). "Nueva Rama" sirve
para seguir una búsqueda de afuera.

1. Clic en **"Nueva Rama"**.
2. Completá el formulario:
   - **Empresa** y **Rol**.
   - **Estado** — etapa inicial (por defecto **"Enviado"**; no se puede empezar en *Rechazado*).
   - **Fecha de postulación** — día en que aplicaste.
   - **Versión de CV** — solo se ofrecen las versiones utilizables (con archivo y sin archivar);
     viene preseleccionado tu Perfil de Salida. Si no tenés ninguna, la pantalla te manda a subir
     un CV en **Perfiles CV**.
   - **Stack (separado por coma)** — ej.: `React, Node, SQL`.
   - **Reclutador (opcional)** — nombre, **Email** y **LinkedIn** de quien lleva la búsqueda. Si
     cargás un dato, el nombre es obligatorio. Si ya guardaste contactos en otras ramas, elegí uno en
     **"Usar un contacto ya cargado"** y se completan solos. El contacto aparece en el detalle de la
     rama y en **Follow-up**.
3. Clic en **"Crear rama"**. La rama aparece en la lista con su primer hito.

### 7.3 Clonar una rama

**"Clonar rama"** abre un proceso nuevo con el mismo CV, **sin copiar notas, salario ni hitos**.

- En una rama externa (Postulante): indicás la **Empresa** y el **Rol** del proceso nuevo.
- En una rama publicada (Recruiter): elegís la **"Vacante de destino"** entre tus otras vacantes
  publicadas.

Confirmá con **"Crear copia"**.

### 7.4 Archivar una rama

**"Archivar postulación"** la saca de los tableros y **conserva su historial**. El **Motivo** es
obligatorio y queda en el hito *Archivo*. La rama mantiene el estado que tenía: "Archivada" es una
marca, no un estado. Solo archiva quien trabaja en la rama, y **solo el Administrador puede
reactivarla** (§19). No se borra nada.

---

## 8. Detalle de una rama

**Ruta:** `/branches/[id]` — se abre desde cualquier tarjeta o fila de rama.

- **Encabezado:** enlace **"Volver a Ramas"**, empresa + badge de estado (y "Archivada") + rol, y
  meta con ubicación, salario, *"Aplicado el <fecha>"* y la fuente (si existe).
- **Acciones (arriba a la derecha):** **"Clonar"** y **"Archivar"**, solo si la rama te toca a vos.
- **Estado del Proceso:** un stepper con las etapas; las alcanzadas muestran ✓ y la actual está
  resaltada.
- **Timeline de Hitos:** la historia completa del proceso: tipo de hito, fecha, días transcurridos,
  observaciones (las que te corresponde leer) y **"Registrado por … · fecha y hora"**. Al pie:
  *"Última actividad hace N días"*.
- **Columna derecha:**
  - **Perfil Utilizado** — la versión de CV con la que se postuló. El Recruiter responsable tiene
    el botón **"Ver CV"**, que descarga el archivo.
  - **Carta de presentación** — si la versión tiene una.
  - **Contacto** — el Recruiter responsable ve al **Postulante** (nombre y email); el Postulante
    ve a su **Reclutador** (nombre, email y LinkedIn, si lo cargó) o, en una rama externa, el
    contacto guardado.
  - **Chat** — ver §17.
  - **Evaluaciones técnicas** (solo en una rama publicada) — las evaluaciones de la rama; el
    Recruiter responsable tiene además **"Asignar evaluación técnica"** (ver §14).
  - **Stack Requerido** — chips de tecnologías.
  - **Post-Mortem / Notas** — las notas propias del Postulante.
  - Chip con el **id** de la rama.

### 8.1 Agregar un hito

El botón **"+ Agregar hito"** aparece para quien trabaja en la rama, mientras el proceso no esté
archivado ni terminado (*Oferta* o *Rechazado*).

| Campo | Contenido |
|---|---|
| **Tipo de evento** | **RRHH**, **Entrevista Técnica**, **Oferta** o **Candidato Rechazado** |
| **Fecha de ejecución** | Por defecto, hoy |
| **Observaciones** | Opcionales; **obligatorias** para *Candidato Rechazado* |

Confirmá con **"Registrar hito"** (o **"Cancelar"**). El hito define el estado de la rama
(*Candidato Rechazado* la deja en *Rechazado*). No se exige un orden entre las etapas. En una rama
publicada, el formulario avisa que las observaciones **no las ve el candidato**.

El sistema agrega por su cuenta otros hitos: **Postulación**, **Archivo**, **Asignación de
responsable**, **Reactivación** y los de una evaluación (**Evaluación asignada**, **entregada**,
**corregida** y **vencida**). Los hitos no se editan ni se borran.

### 8.2 Feedback de una entrevista

Cada hito de **RRHH** o **Entrevista Técnica** admite **un** feedback. Quien trabaja en la rama ve
**"Cargar feedback"** (o **"Ver feedback"** si ya existe). El formulario **"Feedback de la
entrevista"** pide:

- **Puntaje técnico** y **Puntaje cultural** (de 1 a 5).
- **Fortalezas**, **Debilidades** y **Veredicto** (obligatorios, hasta 2000 caracteres cada uno).
- **Habilidades faltantes** (separadas por coma, opcional).

Se guarda con **"Guardar feedback"** y **no se puede modificar**. Los textos se almacenan cifrados.
En una rama publicada **el candidato no lo ve**. Un proceso terminado todavía admite feedback; uno
archivado, no.

---

## 9. Perfiles CV

**Ruta:** `/profiles` (solo Postulante) — versioná tu CV y medí cuál rinde más.

- **"Nueva Versión"** abre **"Nueva versión de CV"**: **Nombre** (ej.: *"v4.0 — Backend
  Focused"*), **Foco**, **Tags (separados por coma)** y **Carta de presentación (opcional)**.
  Confirmá con **"Crear versión"**. La versión nace en *borrador* y queda **disponible** cuando le
  subís el archivo.
- **Banner "Mejor rendimiento"**: destaca la versión con mayor tasa de entrevistas.
- **Sección "Archivadas"**: las versiones que archivaste.
- **Tarjetas de versión:** nombre, badges **"BEST"** (mejor rendimiento) y **"SALIDA"** (tu
  *Perfil de Salida*), fecha de creación, foco, y **Aplicaciones / Entrevistas / ROI** con la
  *"Tasa de entrevistas"* (o *"Sin aplicaciones registradas"*). Una postulación cuenta como
  entrevista si tuvo una **Entrevista Técnica** o una **evaluación aprobada**, una sola vez.

Acciones de cada tarjeta:

| Acción | Qué hace | Cuándo aparece |
|---|---|---|
| **"Subir archivo"** / **"Reemplazar archivo"** | Adjunta el CV (`.pdf` o `.docx`, hasta 10 MB) | Versión no archivada y todavía sin postulaciones |
| **"Ver archivo"** | Descarga el CV | Si la versión tiene un archivo |
| **"Editar"** | Abre **"Editar versión de CV"**; se guarda con **"Guardar cambios"** | Versión no archivada |
| **"Establecer como salida"** | La marca como Perfil de Salida (solo puede haber una) | Versión no archivada que no es la de salida; deshabilitada en un borrador |
| **"Ver ramas"** | Abre **Ramas** filtrada por esta versión | Versión no archivada |
| **"Archivar"** | Deja de poder usarse en postulaciones nuevas; su historial se conserva | Versión disponible o de salida; un borrador no se puede archivar |
| **"Desarchivar"** | La devuelve a *disponible* (no vuelve a ser de salida) | Versión archivada |

**¿Por qué no puedo cambiar el nombre, la carta o el archivo de una versión?** Porque ya se usó en
una postulación: desde ese momento quedan congelados, para que sepas exactamente qué recibió cada
empresa. La pantalla indica *"Ya se usó en una postulación: para cambiarlos, creá una versión
nueva."* El foco y los tags se pueden seguir editando.

El archivo y la carta se guardan **cifrados**. Si archivás tu Perfil de Salida, los reclutadores no
van a poder agregarte como candidato hasta que definas otro.

Si todavía no tenés versiones: *"Todavía no tenés versiones de CV. Creá la primera."*

---

## 10. Analítica

**Ruta:** `/analytics` — de solo lectura. El Postulante ve las métricas de sus procesos; el
Recruiter, las de los procesos a su cargo. Las ramas archivadas también cuentan.

- **4 KPI:** **Tasa de Conversión** (aplicaciones → oferta), **Llegan a Técnica**, **ROI Global**
  (entrevistas / aplicaciones; una evaluación aprobada cuenta como entrevista) y **Gaps de
  Habilidades** (tecnologías a reforzar).
- **Métrica de Conversión del Pipeline:** barras por etapa con cantidad y porcentaje; al pie,
  *"Basado en N aplicaciones totales"*.
- **Fuente de Aplicaciones:** gráfico circular con leyenda (vacío: *"Sin datos de fuentes
  todavía."*).
- **Heatmap de Tecnologías:** por tecnología, **"Avanzó en el proceso"** vs **"Fue rechazado"** y,
  si rendiste evaluaciones, **"Test aprobado"** vs **"Test desaprobado"**. Una misma tecnología
  escrita con distintas mayúsculas cuenta como una sola.
- **ROI por Versión de CV:** barras con el % de entrevistas por versión (el Recruiter las ve como
  *versión — Postulante*). Vacío: *"Ningún perfil tiene aplicaciones registradas."*
- **Análisis de Gap de Habilidades:** chips *"skill Nx"*, que combinan las habilidades faltantes
  del feedback que podés leer con las tecnologías de los procesos rechazados (vacío: *"No se
  detectaron gaps críticos de habilidades."*). Lo medido por una evaluación **manda** sobre eso:
  cuenta la más reciente de cada persona, y una desaprobada aparece como **"Medido"**.

Los gráficos se recalculan al cargar la pantalla; si cambias ramas o CVs, refrescá la página para
verlos al día.

---

## 11. Follow-up & Anti-Ghosting

**Ruta:** `/followup` — combate el "ghosting". Lista las ramas **activas** (sin archivar y sin
terminar) **en las que te toca actuar**:

- el **Postulante**, sus ramas **externas** (contacto: el reclutador que se haya guardado);
- el **Recruiter**, las ramas **publicadas a su cargo** (contacto: el Postulante).

La pantalla muestra:

- El plazo vigente: **"Alerta a los 7 días · crítico a los 15"**. Esos valores los define la
  configuración del servidor, no la pantalla.
- **3 contadores de resumen**: **Ghosting** (crítico, rojo), **Follow-up** (recomendado, ámbar) y
  **Al día** (verde).
- **Tres secciones**, de más a menos urgencia: **"Ghosting crítico"**, **"Follow-up
  recomendado"** y **"Al día"**. Cada fila muestra empresa, estado, rol, contacto (nombre, Email y
  LinkedIn) y los días sin novedades, con:
  - **"Escribir"** — carga esa rama en el panel de plantillas.
  - **"Hecho"** (solo en alerta) — silencia esa rama durante un plazo de aviso.
  - **Chevron (›)** — abre el detalle de la rama.
- **Panel "Plantillas de Follow-up":** tres plantillas según tu rol (*Seguimiento*, *Después de la
  entrevista técnica* y *Proceso demorado*), ya completadas con los nombres, el rol, la empresa y
  tu firma, con su **Asunto** y **Cuerpo**. **"Abrir en el correo"** abre tu programa de correo (o
  **"Copiar texto"** si el contacto no tiene email); cuando el contacto es un Postulante, también
  **"Ir al chat"**. JobBranch no envía ese correo por vos.

**Cómo funciona:** el sistema cuenta los días desde la última actividad (último hito). Una tarea
diaria genera un recordatorio para cada rama que superó el plazo y avisa por **Notificaciones**,
una vez por período sin novedades, a quien trabaja en ella. Agregar un hito reinicia el conteo;
también los de una evaluación, salvo **Evaluación vencida**.

Si no hay procesos activos: *"No hay aplicaciones activas"*.

---

## 12. Vacantes

**Ruta:** `/vacantes` (solo Postulante) — *"Buscá entre las vacantes publicadas y postulate"*.

- **Filtros:** **Tecnologías** (de un catálogo fijo), **Modalidad** y **Seniority**;
  **"Limpiar filtros"** los quita.
- **Tarjetas:** puesto, empresa, modalidad y seniority, tecnologías, quién la publicó, la fecha de
  vencimiento y, si corresponde, **"Ya te postulaste"**.

**Postularte:**

1. Abrí la vacante y hacé clic en **"Postularme"**.
2. Elegí la **Versión de CV**.
3. **"Enviar postulación"**. Se crea una rama **publicada**, visible para vos y para quien publicó
   la vacante. Desde entonces el detalle ofrece **"Ver mi postulación"**.

Podés tener **una sola postulación activa por vacante**. Una vacante pausada, vencida o cerrada no
admite postulaciones nuevas.

---

## 13. Publicaciones

**Ruta:** `/publicaciones` (solo Recruiter) — **"Mis Publicaciones"**.

- Contadores (**Publicadas**, **Pausadas**, **Vencidas**, **Postulaciones recibidas**), filtros por
  estado y una tabla con vacante, estado, tecnologías, ramas, vencimiento y acciones.
- **"Nueva vacante"** abre el formulario: **Título del puesto**, **Empresa**, **Descripción**,
  **Tecnologías requeridas**, **Modalidad**, **Seniority** y **Fecha de vencimiento** (desde
  mañana). Muestra la **"Vista previa para postulantes"** y el **"Alcance de la publicación"**
  (cuántos Postulantes tienen una alerta que coincide).
  - **"Guardar borrador"** — se puede guardar incompleto.
  - **"Publicar vacante"** — exige los datos obligatorios; avisa una única vez a quienes tienen
    una alerta que coincide.

Acciones según el estado (solo un **borrador** se puede editar):

| Estado | Acciones |
|---|---|
| **Borrador** | Editar, Descartar |
| **Publicada** | Agregar candidato, Pausar, Cerrar |
| **Pausada** | Reanudar, Cerrar |
| **Vencida** | Renovar (con una fecha nueva; no vuelve a avisar), Cerrar |
| **Cerrada** | Ninguna: es un estado final |

**"Agregar candidato"** permite buscar, por nombre o tecnología, Postulantes que tengan un Perfil
de Salida; **"Agregar"** crea una rama con ese perfil y avisa a la persona. Cerrar una vacante no
cierra las ramas que ya están en curso.

---

## 14. Evaluaciones técnicas

Un **Recruiter** asigna un test a una rama **publicada**, el **Postulante** lo rinde contra reloj y
el resultado alimenta la analítica. Las ramas externas no tienen evaluaciones: no hay quién las
asigne ni las corrija.

### 14.1 Banco de Tests (Recruiter)

**Ruta:** `/plantillas` — un único banco de **plantillas**, compartido por todos los Recruiters.

- Contadores (**Plantillas activas**, **En borrador**, **Tecnologías cubiertas**, **Evaluaciones
  generadas**) y filtro por **Tecnología**.
- **"Nueva plantilla"** pide **Título**, **Descripción**, **Tecnologías** (del catálogo),
  **Duración (min)**, **Puntaje de aprobación** y las **Preguntas**. Cada una tiene **Tipo**,
  **Puntaje**, **Tecnología** (una de las de la plantilla, o *"Sin tecnología"*) y **Enunciado**:
  - **Opción múltiple** — las opciones, con **exactamente una** marcada como correcta.
  - **Código** — **Lenguaje**, **Rúbrica** y un **código inicial** opcional. El código **no se
    ejecuta**: lo puntúa una persona.
- **"Guardar borrador"** admite una plantilla incompleta. **"Publicar"** exige al menos una
  tecnología y una pregunta, un puntaje de aprobación que no supere el total, dos opciones o más
  por pregunta de opción múltiple, y lenguaje y rúbrica en las de código.

| Estado | Qué se puede hacer |
|---|---|
| **Borrador** | Editar, Publicar, Descartar |
| **Activa** | Asignar; **"Guardar cambios"** (solo si nunca se asignó), **"Derivar nueva versión"**, **"Archivar"** |
| **Archivada** | **"Derivar nueva versión"** (no se vuelve a activar) |

**Derivar** crea un borrador con el número de versión siguiente (1.0 → 1.1). Al publicarlo, la
versión que estaba activa se archiva; las evaluaciones ya asignadas conservan la suya.

### 14.2 Asignar una evaluación (Recruiter)

1. Abrí el detalle de una rama publicada a tu cargo, sin archivar ni terminada.
2. En **"Evaluaciones técnicas"**, clic en **"Asignar evaluación técnica"**.
3. Elegí la **Plantilla** (solo se ofrecen las activas que comparten alguna tecnología con la
   vacante) y la **Fecha límite de entrega**, que tiene que ser futura.
4. **"Confirmar y asignar"**. Queda un hito en la rama y se avisa al Postulante.

Una asignación **no se cancela ni se le cambia la fecha**. Una rama no puede tener a la vez dos
evaluaciones sin rendir de la misma plantilla.

### 14.3 Rendir (Postulante)

1. Entrá a **Evaluaciones** (o desde el aviso o la rama) y abrí la evaluación.
2. **"Comenzar"** y confirmá. Tenés **un solo intento**, y el reloj corre en el servidor **aunque
   cierres la página**. Si la fecha límite llega antes que la duración, tenés menos tiempo y la
   pantalla te lo avisa.
3. Respondé con **"Anterior"**, **"Siguiente"** o los números de **Navegación**. Cada respuesta
   **se guarda sola**.
4. **"Entregar evaluación"**. La confirmación dice cuántas preguntas quedan sin responder.

Si salís, **"Continuar"** retoma el intento. Cuando se acaba el tiempo, se **entrega sola** con lo
respondido. Si no la empezaste antes de la fecha límite, queda **Vencida**. Cuando falta un día y
todavía no la empezaste, te llega un recordatorio (salvo que te la hayan asignado con menos de 24
horas).

### 14.4 Corregir (Recruiter)

La opción múltiple y los ítems sin responder se corrigen solos. Si no queda código por puntuar, el
veredicto sale en el momento de la entrega. Si queda, la corrige el **Recruiter responsable de la
rama**:

1. En la evaluación, **"Corregir"**.
2. Por cada ítem, leé la respuesta y la rúbrica, y cargá **Puntaje asignado** (de 0 al puntaje de
   la pregunta) y **Observaciones** (obligatorias). **"Guardar borrador"**: hasta el veredicto se
   puede cambiar.
3. **"Emitir veredicto"**, habilitado cuando todos los ítems están puntuados y guardados. **Es
   inmutable**: una revisión requiere asignar otra evaluación.

Las observaciones se guardan cifradas y **el candidato no las ve**.

### 14.5 El resultado

Con veredicto, las dos partes tienen **"Ver resultado"**: **Puntaje final**, **Veredicto**
(*Aprobada* o *Desaprobada*), **Tecnologías con brecha** y **Desempeño por tecnología**. Cada
tecnología se aprueba con la misma proporción que la plantilla pide en total. El Postulante ve
además el **Impacto en ROI** de su versión de CV y el **Impacto en el análisis**. No muestra cuál
era la opción correcta, ni las rúbricas, ni las observaciones.

**Cuando se cierra el proceso:** si la rama se archiva, o llega a *Oferta* o *Rechazado* con una
evaluación sin terminar, esa evaluación queda **Archivada sin veredicto** y no cuenta en ninguna
métrica. Reactivar la rama no la recupera.

---

## 15. Alertas

**Ruta:** `/alertas` (solo Postulante) — **"Mis Alertas"**: te avisan cuando se publica una vacante
que te interesa.

- **"Nueva alerta"**: **Tecnologías** (al menos una), **Modalidad** y **Seniority** (o
  *"Cualquiera"*). El formulario indica cuántas vacantes publicadas coinciden hoy; **solo se te
  notifican las que se publiquen a partir de ahora**. Confirmá con **"Crear alerta"**.
- Cada alerta se puede **pausar y reactivar** (casilla), **editar** o **eliminar** (las
  notificaciones ya recibidas se conservan).
- Podés tener hasta **5 alertas activas**, y no dos con los mismos criterios.

---

## 16. Notificaciones

**Ruta:** `/notificaciones` — tu bandeja de avisos.

- Vistas **"Todas"**, **"No leídas"** y **"Archivadas"**, y filtro por tipo.
- Agrupadas en **"Hoy"**, **"Esta semana"** y **"Anteriores"**.
- Abrir una notificación te lleva a la vacante, a la rama o a la evaluación. Además podés **"Marcar como no
  leída"**, **"Archivar"** y **"Marcar todas como leídas"**.

| Tipo | Quién la recibe | Cuándo |
|---|---|---|
| **Nueva vacante** | Postulante | Se publica una vacante que coincide con una de tus alertas |
| **Cambio de estado de rama** | La otra parte de la rama | Cambia la etapa, se archiva o reactiva, o el Recruiter abre un proceso nuevo; una reasignación avisa al nuevo responsable y al Postulante |
| **Recordatorio de seguimiento** | Quien trabaja en la rama | La rama superó el plazo sin novedades |
| **Mensaje recibido** | La otra parte del chat | Te escriben |
| **Evaluación pendiente** | Postulante y Recruiter | Al Postulante: le asignan un test, o vence en un día y no lo empezó. Al Recruiter: una entrega espera corrección |
| **Resultado de evaluación** | Postulante y Recruiter | Hay veredicto (no le llega a quien lo emitió). Al Recruiter, además: un test venció sin que se iniciara |

**Preferencias** (menú **Configuración**, `/configuracion/notificaciones`): por cada tipo elegís
**"Recibir"** y **"Email"**. En la aplicación los avisos que recibís aparecen **siempre**; el correo
es una copia adicional (requiere que el entorno tenga configurado el envío). El recordatorio de
seguimiento es **obligatorio** para el Recruiter. Los cambios valen para las notificaciones
futuras. **"Restablecer valores por defecto"** y **"Guardar cambios"**.

---

## 17. Mensajes

El chat está dentro del **detalle de una rama** y lo usan sus dos partes: el **Postulante** y el
**Recruiter responsable**.

- Escribí en **"Escribí un mensaje..."** (hasta 4000 caracteres) y enviá con **"Enviar"** o
  `Enter` (`Shift + Enter` hace un salto de línea).
- Podés insertar un **emoji**, adjuntar un **archivo** (PDF, DOCX, ZIP, RAR) o una **imagen** (PNG,
  JPG, WEBP), de hasta 10 MB. Los adjuntos solo los pueden abrir las dos partes.
- Las marcas indican **Enviado**, **Entregado** y **Leído**.
- La ventana se puede minimizar. En el teléfono es una tarjeta más dentro de la página.

En una **rama externa** no hay un Recruiter registrado del otro lado: lo que escribas no le llega a
nadie.

---

## 18. Mis datos

**Ruta:** `/configuracion/datos` (solo Recruiter) — lo que ve el Postulante de las postulaciones
que tenés a cargo.

- **Nombre** y **Email** son de solo lectura.
- **LinkedIn** se puede editar (una dirección `https` de linkedin.com; dejarlo vacío lo borra).
  Confirmá con **"Guardar"**.

---

## 19. Administrar ramas (solo Administrador)

**Ruta:** `/admin/ramas` (menú **Ramas (admin)**) — *"Reasigná el responsable de una postulación
publicada o reactivá una archivada."*

- Filtros **"Activas"**, **"Archivadas"** y **"Todas"**.
- Cada tarjeta muestra rol, empresa, estado, Postulante, **"A cargo de …"** (o **"Postulación
  externa"**) y la última actualización.
- **"Reasignar"** (ramas publicadas sin archivar): elegís el **Nuevo responsable**. El cambio queda
  en el historial de la rama y se avisa al nuevo Recruiter y al Postulante.
- **"Reactivar"** (ramas archivadas, de los dos tipos): vuelve a los tableros con su historial
  intacto.

El Administrador no es parte de ninguna rama: no abre su detalle, ni sus mensajes, ni el CV.

### Auditoría

**Ruta:** `/admin/auditoria` (menú **Auditoría**) — *"Quién hizo cada cambio, cuándo, y qué valores
había antes."*

- **"Ramas"**: cada cambio de una rama, con su autor, la fecha y hora y los datos que cambiaron.
  **"Ver antes y después"** compara todos los datos.
- **"Accesos"**: inicios de sesión, cierres e intentos fallidos.
- Los dos se filtran por **Desde**, **Hasta**, **Usuario** (nombre o email) y **Acción**.
- **"Exportar a Excel (CSV)"** descarga todos los registros que cumplen los filtros.

---

## 20. Administración de permisos (solo Administrador)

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

El Administrador tiene además los permisos de **respaldo** de la base de datos (copiar, verificar y
restaurar). No tienen pantalla: se usan a través de la API.

---

## 21. Qué ve cada rol (permisos)

Con los permisos con que nace cada cuenta:

| Sección / acción | Postulante | Recruiter | Administrador |
|---|---|---|---|
| Dashboard, Ramas y detalle de rama | ✔ | ✔ (a su cargo) | — |
| Crear una rama externa | ✔ | — | — |
| Rama **externa**: hitos, feedback, clonar, archivar | ✔ | — | — |
| Rama **publicada**: hitos, feedback, clonar, archivar, abrir el CV | — (solo lectura) | ✔ (a su cargo) | — |
| Mensajes | ✔ | ✔ | — |
| Perfiles CV | ✔ | — | — |
| Vacantes: buscar y postularse | ✔ | — | — |
| Alertas | ✔ | — | — |
| Publicaciones y "Agregar candidato" | — | ✔ | — |
| Banco de Tests | — | ✔ | — |
| Asignar y corregir evaluaciones | — | ✔ (a su cargo) | — |
| Rendir una evaluación | ✔ (las suyas) | — | — |
| Ver evaluaciones y su resultado | ✔ | ✔ (a su cargo) | — |
| Analítica | ✔ (sus procesos) | ✔ (a su cargo) | — |
| Follow-up | ✔ (externas) | ✔ (publicadas a su cargo) | — |
| Notificaciones y preferencias | ✔ | ✔ | — |
| Mis datos | — | ✔ | — |
| Reasignar y reactivar ramas | — | — | ✔ |
| Reportes de auditoría | — | — | ✔ |
| Ver los permisos propios | ✔ | ✔ | ✔ |
| Administrar grupos y raíces; listar usuarios | — | — | ✔ |
| Respaldos (solo por la API) | — | — | ✔ |

El Administrador puede cambiar qué grupos tiene cada persona, así que un menú concreto puede
diferir de esta tabla. El menú y los botones que no te corresponden **no se muestran**, y el
servidor verifica igualmente cada petición.

---

## 22. Estados y etiquetas

**Estado de una rama:**

| Estado | Significado | Color (badge) |
|---|---|---|
| **Enviado** | Postulación enviada, sin avance aún | azul |
| **Entrevista Técnica** | En proceso con el equipo técnico | ámbar |
| **RRHH** | En proceso con recursos humanos | celeste |
| **Oferta** | Recibiste una oferta (estado final) | verde esmeralda |
| **Rechazado** | Descartado (estado final) | rojo |

**"Archivada"** (gris) no es un estado: es una marca que se suma al estado que la rama tenía.

**Estado de una vacante:** *Borrador*, *Publicada*, *Pausada*, *Vencida* (pasó su fecha de
vencimiento) y *Cerrada* (final). Solo una publicada y sin vencer admite postulaciones.

**Estado de una versión de CV:** *borrador* (sin archivo), *disponible*, *de salida* (**SALIDA**) y
*archivada*.

**Estado de una plantilla de test:** *Borrador*, *Activa* y *Archivada* (§14.1).

**Estado de una evaluación:**

| Estado | Significado |
|---|---|
| **Asignada** | Esperando que el Postulante la empiece |
| **En curso** | El intento está corriendo |
| **Pendiente de revisión** | Entregada, con código por puntuar |
| **Corregida** | Tiene veredicto: *Aprobada* o *Desaprobada* |
| **Vencida** | Pasó la fecha límite sin que se iniciara (final) |
| **Archivada** | El proceso se cerró. Sin veredicto, no cuenta en ninguna métrica |

**Etiquetas y alertas:**

| Etiqueta | Significado |
|---|---|
| **"Nd sin resp."** / **"ghosting"** | La rama superó el plazo de aviso sin novedades. El plazo lo define el servidor (7 días por defecto) |
| **"SALIDA"** (Perfiles CV) | Esa versión es tu Perfil de Salida |
| **"BEST"** (Perfiles CV) | Versión con mejor tasa de entrevistas |
| **Ghosting / Follow-up / Al día** | Urgencia según los días sin novedades (crítica / recomendada / ok) |
| Medidor de contraseña (rojo → verde) | Cumplimiento de las 4 reglas de contraseña |

---

## 23. Preguntas frecuentes y solución de problemas

**No puedo iniciar sesión**
Verificá el email y la contraseña (mayúsculas/minúsculas). La aplicación todavía no permite
recuperar una contraseña olvidada; para probar el sistema usá una cuenta de demostración (§2).

**"La sesión expiró" o me salta al login sin aviso**
El servidor se reinició (desarrollo con recarga automática) y **todas las sesiones se cierran por
diseño**. Volvé a iniciar sesión. Si persiste, avisá al soporte del entorno.

**La pantalla muestra "Cargando…" o un error**
El servidor (API) puede estar caído. Verificá que los servicios estén activos y que estés en la
URL correcta (`localhost:3000`). Recargá la página; si el error continúa, contactá al soporte.

**No veo una sección del menú (p. ej. Administración)**
Es normal: tu rol no tiene esos permisos. El menú solo muestra lo que tu rol puede usar.

**No puedo agregar un hito**
El botón solo aparece para quien trabaja en la rama (§7): en una rama publicada, el Recruiter
responsable. Además, un proceso terminado (*Oferta*, *Rechazado*) o archivado no admite hitos.

**No veo el feedback de mi entrevista**
En una rama publicada lo escribe el Recruiter y solo lo lee quien está a cargo del proceso.

**No puedo postularme a una vacante**
La vacante puede estar pausada, vencida o cerrada; ya tenés una postulación activa a ella; o no
tenés ninguna versión de CV utilizable (subí un archivo en Perfiles CV).

**No aparecen alertas en Follow-up**
Solo se listan las ramas activas en las que te toca actuar, y están en alerta cuando superan el
plazo de aviso. **"Hecho"** las silencia durante un plazo. Los recordatorios se generan una vez por
día.

**¿Puedo pausar una evaluación?**
No. Hay un solo intento y el tiempo lo lleva el servidor: sigue corriendo aunque cierres la página.
Mientras quede tiempo podés volver con **"Continuar"**.

**¿Por qué se canceló mi evaluación?**
Porque el proceso se cerró: la rama se archivó o llegó a *Oferta* o *Rechazado* antes de que la
evaluación terminara. Queda *Archivada*, sin veredicto, y no afecta tus métricas.

**¿Por qué no puedo editar una plantilla?**
Porque ya se asignó, o está archivada. Usá **"Derivar nueva versión"**, cambiá el borrador y
publicalo.

**¿Puedo borrar una rama o un CV?**
No se borran: las ramas y las versiones de CV se **archivan**, y los hitos son inmutables: son tu
historial. Una versión de CV en **borrador** no se puede borrar ni archivar. Solo se puede descartar
una vacante o una plantilla en borrador y eliminar una alerta.

**No recuerdo qué versión de CV mandé a cada empresa**
Está en el detalle de cada rama, en la tarjeta **"Perfil Utilizado"**, y en el chip de la tarjeta
en la lista de Ramas.

---

### Referencias

- Interfaz real: `apps/web/app/` (rutas) y `apps/web/features/` (pantallas).
- Permisos de la UI: `apps/web/config/permissions.config.ts` + hook `usePermissions`.
- Requisitos y reglas de negocio: `docs/DOCUMENTACION.md` y
  `docs/GUIA-ARQUITECTURA-JOBBRANCH.md`.
- Operación del entorno (soporte técnico): `docs/RUNBOOK.md`.
