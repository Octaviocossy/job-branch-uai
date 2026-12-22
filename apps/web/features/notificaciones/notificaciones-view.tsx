"use client";

import { Archive, Bell, MailOpen, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { NOTIFICACION_TIPO_CONFIG } from "@/config/notificacion.config";
import { codigoParaRuta } from "@/config/permissions.config";
import { useAbrirNotificacion } from "@/hooks/use-abrir-notificacion";
import { useArchivarNotificacion } from "@/hooks/use-archivar-notificacion";
import { useMarcarNoLeida } from "@/hooks/use-marcar-no-leida";
import { useMarcarTodasLeidas } from "@/hooks/use-marcar-todas-leidas";
import { useNoLeidas } from "@/hooks/use-no-leidas";
import { useNotificaciones } from "@/hooks/use-notificaciones";
import { usePermissions } from "@/hooks/use-permissions";
import { type ApiError, EResult, type Notificacion, type NotificacionTipo, type NotificacionVista, notificacionTipoSchema, type TResult } from "@/models";
import { diaLocal, formatearMomento, sumarDias } from "@/utilities/date.utility";
import { cn } from "@/utilities/tailwind.utility";

const VISTAS: ReadonlyArray<{ vista: NotificacionVista; label: string; vacia: string }> = [
  { vista: "todas", label: "Todas", vacia: "No tenés notificaciones nuevas" },
  { vista: "no-leidas", label: "No leídas", vacia: "No tenés notificaciones nuevas" },
  { vista: "archivadas", label: "Archivadas", vacia: "No tenés notificaciones archivadas" },
];

const PREFERENCIAS_HREF = "/configuracion/notificaciones";

function rutaDe({ tipoOrigen, idOrigen }: Notificacion): string | null {
  switch (tipoOrigen) {
    case "Vacante":
      return `/vacantes/${idOrigen}`;
    case "Rama":
    case "Chat":
      return `/branches/${idOrigen}`;
    case "Evaluacion":
      return null; // no screen shows an evaluation yet
  }
}

function agruparPorFecha(items: Notificacion[], ahora: Date): Array<{ titulo: string; items: Notificacion[] }> {
  const hoy = diaLocal(ahora);
  const inicioSemana = diaLocal(sumarDias(ahora, -6));
  const dia = ({ fechaEmision }: Notificacion) => diaLocal(new Date(fechaEmision));

  return [
    { titulo: "Hoy", items: items.filter((item) => dia(item) >= hoy) },
    { titulo: "Esta semana", items: items.filter((item) => dia(item) < hoy && dia(item) >= inicioSemana) },
    { titulo: "Anteriores", items: items.filter((item) => dia(item) < inicioSemana) },
  ].filter((grupo) => grupo.items.length > 0);
}

export function NotificacionesView() {
  const router = useRouter();
  const { can, canDo } = usePermissions();
  const [vista, setVista] = useState<NotificacionVista>("todas");
  const [tipo, setTipo] = useState<NotificacionTipo | undefined>(undefined);
  const [aviso, setAviso] = useState<string | null>(null);
  const notificaciones = useNotificaciones({ vista, tipo });
  const noLeidas = useNoLeidas(can("notificacion.countUnread"));
  const abrir = useAbrirNotificacion();
  const archivar = useArchivarNotificacion();
  const marcarNoLeida = useMarcarNoLeida();
  const marcarTodas = useMarcarTodasLeidas();

  // Only someone with alerts is told about new vacancies.
  const tipos = notificacionTipoSchema.options.filter((opcion) => opcion !== "NUEVA_VACANTE" || can("suscripcion.list"));
  const codigoPreferencias = codigoParaRuta(PREFERENCIAS_HREF);

  const informar = (result: TResult<unknown>) => setAviso(result.type === EResult.ERROR ? result.value.getUserMessage() : null);

  const handleAbrir = async (notificacion: Notificacion) => {
    setAviso(null);
    const result = await abrir.mutateAsync(notificacion.id);

    if (result.type === EResult.ERROR) {
      setAviso(result.value.getUserMessage());
      return;
    }

    const ruta = rutaDe(notificacion);

    if (result.value.accesible && ruta) {
      router.push(ruta);
    } else {
      setAviso("El contenido de esta notificación ya no está disponible.");
    }
  };

  const paginas = notificaciones.data?.pages ?? [];
  const items = paginas.flatMap((pagina) => (pagina.type === EResult.SUCCESS ? pagina.value.items : []));
  const error: ApiError | undefined = paginas.flatMap((pagina) => (pagina.type === EResult.ERROR ? pagina.value : []))[0];
  const ahora = new Date();

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Notificaciones</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">Todo lo que pasó en tus procesos, en un solo lugar</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {codigoPreferencias && can(codigoPreferencias) && (
            <Button asChild variant="outline">
              <Link href={PREFERENCIAS_HREF}>
                <SlidersHorizontal className="h-4 w-4" />
                Preferencias
              </Link>
            </Button>
          )}
          {canDo("markAllNotificacionesRead") && (
            <Button disabled={noLeidas === 0 || marcarTodas.isPending} onClick={async () => informar(await marcarTodas.mutateAsync())}>
              Marcar todas como leídas
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <fieldset className="flex gap-4">
          <legend className="sr-only">Vista</legend>
          {VISTAS.map((opcion) => (
            <button
              key={opcion.vista}
              type="button"
              aria-pressed={vista === opcion.vista}
              onClick={() => setVista(opcion.vista)}
              className={cn("text-sm", vista === opcion.vista ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              {opcion.label}
              {opcion.vista === "no-leidas" && noLeidas > 0 && ` (${noLeidas})`}
            </button>
          ))}
        </fieldset>
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">Filtrar por tipo</legend>
          {[undefined, ...tipos].map((opcion) => (
            <button
              key={opcion ?? "todos"}
              type="button"
              aria-pressed={tipo === opcion}
              onClick={() => setTipo(opcion)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs",
                tipo === opcion ? "border-primary/50 bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:bg-secondary",
              )}
            >
              {opcion ? NOTIFICACION_TIPO_CONFIG[opcion].filtro : "Todos los tipos"}
            </button>
          ))}
        </fieldset>
      </div>

      {aviso && (
        <p role="alert" className="rounded-md border border-amber-400/20 bg-amber-400/10 px-4 py-3 text-sm text-amber-500">
          {aviso}
        </p>
      )}

      {notificaciones.isPending && <p className="text-sm text-muted-foreground">Cargando notificaciones…</p>}
      {error && <p className="text-destructive text-sm">{error.getUserMessage()}</p>}
      {!notificaciones.isPending && !error && items.length === 0 && (
        <div className="flex flex-col items-center py-16 text-center">
          <Bell className="mb-3 h-10 w-10 text-muted-foreground/40" />
          <p className="text-sm text-muted-foreground">{VISTAS.find((opcion) => opcion.vista === vista)?.vacia}</p>
        </div>
      )}

      {agruparPorFecha(items, ahora).map((grupo) => (
        <section key={grupo.titulo} className="space-y-2">
          <h2 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{grupo.titulo}</h2>
          <ul className="space-y-2">
            {grupo.items.map((notificacion) => (
              <li key={notificacion.id}>
                <NotificacionFila
                  notificacion={notificacion}
                  ahora={ahora}
                  onAbrir={() => handleAbrir(notificacion)}
                  onNoLeida={async () => informar(await marcarNoLeida.mutateAsync(notificacion.id))}
                  onArchivar={async () => informar(await archivar.mutateAsync(notificacion.id))}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}

      {notificaciones.hasNextPage && (
        <Button variant="outline" disabled={notificaciones.isFetchingNextPage} onClick={() => notificaciones.fetchNextPage()}>
          Ver más
        </Button>
      )}
    </div>
  );
}

interface NotificacionFilaProps {
  notificacion: Notificacion;
  ahora: Date;
  onAbrir: () => void;
  onNoLeida: () => void;
  onArchivar: () => void;
}

function NotificacionFila({ notificacion, ahora, onAbrir, onNoLeida, onArchivar }: NotificacionFilaProps) {
  const { canDo } = usePermissions();
  const { tipo, titulo, mensaje, estado, fechaEmision } = notificacion;
  const config = NOTIFICACION_TIPO_CONFIG[tipo];
  const sinLeer = estado === "Entregada";

  return (
    <div className={cn("flex items-center gap-3 rounded-lg border p-3", sinLeer ? "border-primary/30 bg-primary/5" : "border-border bg-card")}>
      <button type="button" disabled={!canDo("openNotificacion")} onClick={onAbrir} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-md", config.className)}>
          <config.icon className="h-4 w-4" />
        </span>
        <span className="min-w-0 wrap-break-word">
          <span className="block text-xs text-muted-foreground">
            {config.label} · {formatearMomento(new Date(fechaEmision), ahora)}
          </span>
          <span className={cn("block text-sm text-foreground", sinLeer && "font-semibold")}>{titulo}</span>
          <span className="block text-xs text-muted-foreground">{mensaje}</span>
        </span>
      </button>
      {sinLeer && (
        <span className="h-2 w-2 shrink-0 rounded-full bg-primary">
          <span className="sr-only">Sin leer</span>
        </span>
      )}
      {estado === "Leída" && canDo("markNotificacionUnread") && (
        <Button variant="ghost" size="sm" aria-label={`Marcar como no leída: ${titulo}`} title="Marcar como no leída" onClick={onNoLeida}>
          <MailOpen className="h-3.5 w-3.5" />
        </Button>
      )}
      {estado !== "Archivada" && canDo("archiveNotificacion") && (
        <Button variant="outline" size="sm" aria-label={`Archivar: ${titulo}`} title="Archivar" onClick={onArchivar}>
          <Archive className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
}
