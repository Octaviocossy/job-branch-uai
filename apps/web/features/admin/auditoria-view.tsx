"use client";

import { type FormEvent, type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { ACCIONES_DE_ACCESO, ACCIONES_DE_RAMA, cambiosDe, resumenDe } from "@/features/admin/auditoria-cambios";
import { useAuditExport, useAuditReport } from "@/hooks/use-audit-report";
import { usePermissions } from "@/hooks/use-permissions";
import { AUDIT_REPORT_PAGE_SIZE, type BranchAuditAction, type BranchAuditReportItem, EResult, type SessionAuditAction, type SessionAuditReportItem, type TResult } from "@/models";
import { audit_service } from "@/services/audit.service";
import { aCsv } from "@/utilities/csv.utility";
import { diaLocal, formatearFechaHora } from "@/utilities/date.utility";
import { saveAs } from "@/utilities/save-file.utility";
import { cn } from "@/utilities/tailwind.utility";

const REPORTES = ["Ramas", "Accesos"] as const;

type Reporte = (typeof REPORTES)[number];

/** The audit reports: what happened to each branch, and who came in and out of the application. */
export function AuditoriaView() {
  const { canDo } = usePermissions();
  const [reporte, setReporte] = useState<Reporte>("Ramas");
  const visibles = canDo("viewSessionAudit") ? REPORTES : REPORTES.filter((opcion) => opcion === "Ramas");

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="font-semibold text-foreground text-xl">Auditoría</h1>
        <p className="mt-0.5 text-muted-foreground text-sm">Quién hizo cada cambio, cuándo, y qué valores había antes.</p>
      </div>

      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">Elegir reporte</legend>
        {visibles.map((opcion) => (
          <button
            key={opcion}
            type="button"
            aria-pressed={reporte === opcion}
            onClick={() => setReporte(opcion)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs transition-colors",
              reporte === opcion ? "border-primary/50 bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:bg-secondary",
            )}
          >
            {opcion}
          </button>
        ))}
      </fieldset>

      {reporte === "Ramas" ? <ReporteDeRamas /> : <ReporteDeAccesos />}
    </div>
  );
}

const nombreDe = (persona: { nombre: string; email: string } | null, sinNadie: string) => (persona ? `${persona.nombre} (${persona.email})` : sinNadie);

function ReporteDeRamas() {
  return (
    <ReporteDeAuditoria<BranchAuditAction, BranchAuditReportItem>
      nombre="ramas"
      acciones={ACCIONES_DE_RAMA}
      pedir={audit_service.branches}
      encabezados={["Fecha y hora", "Usuario", "Acción", "Rama", "Cambios"]}
      columnasDelArchivo={["Fecha y hora", "Usuario", "Acción", "Hito", "Rama", "Cambios"]}
      filaDelArchivo={(item) => [
        formatearFechaHora(new Date(item.occurredAt)),
        nombreDe(item.actor, "Sistema"),
        ACCIONES_DE_RAMA[item.action],
        item.hito ?? "",
        item.branch ? `${item.branch.role} en ${item.branch.company}, de ${item.branch.postulante}` : "",
        resumenDe(item),
      ]}
      renderFila={(item) => <FilaDeRama key={item.id} item={item} />}
    />
  );
}

function FilaDeRama({ item }: { item: BranchAuditReportItem }) {
  const { occurredAt, actor, action, hito, branch } = item;

  return (
    <tr className="border-border border-t align-top">
      <Celda className="whitespace-nowrap">{formatearFechaHora(new Date(occurredAt))}</Celda>
      <Celda>
        <Persona persona={actor} sinNadie="Sistema" />
      </Celda>
      <Celda>
        {ACCIONES_DE_RAMA[action]}
        {hito && <span className="block text-muted-foreground text-xs">Hito: {hito}</span>}
      </Celda>
      <Celda>
        {branch ? (
          <>
            {branch.role} en {branch.company}
            <span className="block text-muted-foreground text-xs">{branch.postulante}</span>
          </>
        ) : (
          "—"
        )}
      </Celda>
      <Celda className="min-w-64">
        <p>{resumenDe(item)}</p>
        <details className="mt-1">
          <summary className="cursor-pointer text-primary text-xs">Ver antes y después</summary>
          <table className="mt-2 w-full text-xs">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="py-1 pr-3 font-medium">Dato</th>
                <th className="py-1 pr-3 font-medium">Antes</th>
                <th className="py-1 font-medium">Después</th>
              </tr>
            </thead>
            <tbody>
              {cambiosDe(item).map(({ campo, antes, despues, cambio }) => (
                <tr key={campo} className={cn("border-border border-t", cambio && "font-medium text-foreground")}>
                  <td className="py-1 pr-3">{campo}</td>
                  <td className="py-1 pr-3">{antes}</td>
                  <td className="py-1">{despues}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </Celda>
    </tr>
  );
}

function ReporteDeAccesos() {
  return (
    <ReporteDeAuditoria<SessionAuditAction, SessionAuditReportItem>
      nombre="accesos"
      acciones={ACCIONES_DE_ACCESO}
      pedir={audit_service.sessions}
      encabezados={["Fecha y hora", "Usuario", "Acción"]}
      columnasDelArchivo={["Fecha y hora", "Usuario", "Acción"]}
      filaDelArchivo={({ occurredAt, usuario, email, action }) => [
        formatearFechaHora(new Date(occurredAt)),
        nombreDe(usuario, `Sin cuenta (${email})`),
        ACCIONES_DE_ACCESO[action],
      ]}
      renderFila={({ id, occurredAt, usuario, email, action }) => (
        <tr key={id} className="border-border border-t align-top">
          <Celda className="whitespace-nowrap">{formatearFechaHora(new Date(occurredAt))}</Celda>
          <Celda>
            <Persona persona={usuario ?? { nombre: "Sin cuenta", email }} sinNadie="Sin cuenta" />
          </Celda>
          <Celda className={action === "LOGIN_FAILED" ? "text-destructive" : undefined}>{ACCIONES_DE_ACCESO[action]}</Celda>
        </tr>
      )}
    />
  );
}

function Celda({ className, children }: { className?: string; children: ReactNode }) {
  return <td className={cn("px-3 py-2", className)}>{children}</td>;
}

function Persona({ persona, sinNadie }: { persona: { nombre: string; email: string } | null; sinNadie: string }) {
  if (!persona) return sinNadie;

  return (
    <>
      {persona.nombre}
      <span className="block break-all text-muted-foreground text-xs">{persona.email}</span>
    </>
  );
}

interface Filtros<Accion> {
  desde?: string;
  hasta?: string;
  usuario?: string;
  accion?: Accion;
}

interface ReporteProps<Accion extends string, Item> {
  nombre: string;
  acciones: Record<Accion, string>;
  pedir: (query: Filtros<Accion> & { pagina: number; limite: number }, signal?: AbortSignal) => Promise<TResult<{ items: Item[]; total: number }>>;
  encabezados: readonly string[];
  columnasDelArchivo: readonly string[];
  filaDelArchivo: (item: Item) => string[];
  renderFila: (item: Item) => ReactNode;
}

/** What both reports share: the filters, the pages and the file. */
function ReporteDeAuditoria<Accion extends string, Item>({ nombre, acciones, pedir, encabezados, columnasDelArchivo, filaDelArchivo, renderFila }: ReporteProps<Accion, Item>) {
  const [filtros, setFiltros] = useState<Filtros<Accion>>({});
  const [pagina, setPagina] = useState(1);
  const { data, isLoading, isFetching } = useAuditReport(nombre, pedir, { ...filtros, pagina, limite: AUDIT_REPORT_PAGE_SIZE });
  const exportacion = useAuditExport(pedir);
  const total = data?.type === EResult.SUCCESS ? data.value.total : 0;
  const paginas = Math.max(1, Math.ceil(total / AUDIT_REPORT_PAGE_SIZE));

  const filtrar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const campos = new FormData(event.currentTarget);
    const leer = (campo: string) => String(campos.get(campo) ?? "").trim() || undefined;

    setPagina(1);
    setFiltros({ desde: leer("desde"), hasta: leer("hasta"), usuario: leer("usuario"), accion: leer("accion") as Accion | undefined });
  };

  const exportar = () => {
    exportacion.mutate(filtros, {
      onSuccess: (result) => {
        if ("items" in result) {
          saveAs(aCsv(columnasDelArchivo, result.items.map(filaDelArchivo)), `auditoria-${nombre}-${diaLocal(new Date())}.csv`);
        }
      },
    });
  };

  return (
    <section aria-label={`Reporte de ${nombre}`} className="space-y-4">
      <form
        onSubmit={filtrar}
        onReset={() => {
          setPagina(1);
          setFiltros({});
        }}
        className="grid gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <Campo id={`${nombre}-desde`} label="Desde">
          <Input id={`${nombre}-desde`} name="desde" type="date" />
        </Campo>
        <Campo id={`${nombre}-hasta`} label="Hasta">
          <Input id={`${nombre}-hasta`} name="hasta" type="date" />
        </Campo>
        <Campo id={`${nombre}-usuario`} label="Usuario">
          <Input id={`${nombre}-usuario`} name="usuario" maxLength={100} placeholder="Nombre o email" />
        </Campo>
        <Campo id={`${nombre}-accion`} label="Acción">
          <NativeSelect id={`${nombre}-accion`} name="accion">
            <option value="">Todas</option>
            {Object.entries<string>(acciones).map(([valor, etiqueta]) => (
              <option key={valor} value={valor}>
                {etiqueta}
              </option>
            ))}
          </NativeSelect>
        </Campo>
        <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
          <Button type="submit" size="sm">
            Filtrar
          </Button>
          <Button type="reset" size="sm" variant="outline">
            Limpiar
          </Button>
          <Button type="button" size="sm" variant="outline" className="ml-auto" disabled={total === 0 || exportacion.isPending} onClick={exportar}>
            {exportacion.isPending ? "Exportando…" : "Exportar a Excel (CSV)"}
          </Button>
        </div>
      </form>

      {exportacion.data && "error" in exportacion.data && <p className="text-destructive text-sm">{exportacion.data.error.getUserMessage()}</p>}
      {isLoading && <p className="text-muted-foreground text-sm">Cargando registros…</p>}
      {data?.type === EResult.ERROR && <p className="text-destructive text-sm">{data.value.getUserMessage()}</p>}

      {data?.type === EResult.SUCCESS &&
        (data.value.items.length === 0 ? (
          <p className="rounded-lg border border-border bg-card p-10 text-center text-muted-foreground text-sm">No hay registros para mostrar.</p>
        ) : (
          <>
            <div className="overflow-x-auto rounded-lg border border-border bg-card" aria-busy={isFetching}>
              <table className="w-full text-sm">
                <thead className="text-left text-muted-foreground text-xs">
                  <tr>
                    {encabezados.map((encabezado) => (
                      <th key={encabezado} className="px-3 py-2 font-medium">
                        {encabezado}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>{data.value.items.map(renderFila)}</tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-muted-foreground text-sm">
              <p>
                {total} {total === 1 ? "registro" : "registros"} · Página {pagina} de {paginas}
              </p>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>
                  Anterior
                </Button>
                <Button type="button" size="sm" variant="outline" disabled={pagina >= paginas} onClick={() => setPagina(pagina + 1)}>
                  Siguiente
                </Button>
              </div>
            </div>
          </>
        ))}
    </section>
  );
}

function Campo({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
