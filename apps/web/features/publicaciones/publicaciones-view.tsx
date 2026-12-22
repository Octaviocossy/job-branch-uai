"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { TecnologiaChip } from "@/components/tecnologia-chip";
import { Button } from "@/components/ui/button";
import { VACANTE_ESTADOS } from "@/config/vacante-estado.config";
import { useCambiarEstadoVacante } from "@/hooks/use-cambiar-estado-vacante";
import { useMisPublicaciones } from "@/hooks/use-mis-publicaciones";
import { usePermissions } from "@/hooks/use-permissions";
import { EResult, type MiPublicacion, type VacanteEstado } from "@/models";
import { formatearDia } from "@/utilities/date.utility";
import { cn } from "@/utilities/tailwind.utility";
import { AgregarCandidatoDialog } from "./agregar-candidato-dialog";
import { CerrarVacanteDialog, DescartarVacanteDialog, RenovarVacanteDialog } from "./publicacion-dialogs";
import { VacanteEstadoBadge } from "./vacante-estado-badge";

type Dialogo = "candidato" | "cerrar" | "descartar" | "renovar";

interface Aviso {
  tipo: "ok" | "error";
  texto: string;
}

export function PublicacionesView() {
  const publicacionesQuery = useMisPublicaciones();
  const cambiarEstado = useCambiarEstadoVacante();
  const { canDo } = usePermissions();
  const [filtro, setFiltro] = useState<VacanteEstado | null>(null);
  const [dialogo, setDialogo] = useState<{ tipo: Dialogo; vacante: MiPublicacion } | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);

  if (publicacionesQuery.isPending || !publicacionesQuery.data) {
    return <div className="p-6 text-sm text-muted-foreground">Cargando publicaciones…</div>;
  }

  const result = publicacionesQuery.data;

  if (result.type === EResult.ERROR) {
    return <div className="p-6 text-sm text-destructive">{result.value.getUserMessage()}</div>;
  }

  const { items } = result.value;
  const cantidadEn = (estado: VacanteEstado) => items.filter((vacante) => vacante.estado === estado).length;
  const postulaciones = items.filter(({ estado }) => estado !== "Borrador" && estado !== "Cerrada").reduce((total, { ramas }) => total + ramas, 0);
  const visibles = VACANTE_ESTADOS.filter((estado) => filtro === null || estado === filtro).flatMap((estado) => items.filter((vacante) => vacante.estado === estado));

  const handleCambio = async (accion: "pausar" | "reanudar", vacante: MiPublicacion) => {
    setAviso(null);
    const cambio = await cambiarEstado.mutateAsync({ accion, id: vacante.id });

    if (cambio.type === EResult.ERROR) {
      setAviso({ tipo: "error", texto: cambio.value.getUserMessage() });
      return;
    }

    setAviso({ tipo: "ok", texto: accion === "pausar" ? `Pausaste "${vacante.titulo}"` : `"${vacante.titulo}" vuelve a recibir postulaciones` });
  };

  const abrirDialogo = (tipo: Dialogo, vacante: MiPublicacion) => {
    setAviso(null);
    setDialogo({ tipo, vacante });
  };

  const cerrarDialogo = () => setDialogo(null);
  const terminarDialogo = (texto: string) => {
    setDialogo(null);
    setAviso({ tipo: "ok", texto });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Mis Publicaciones</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">Creá y gestioná el ciclo de vida de tus vacantes</p>
        </div>
        {canDo("createVacante") && (
          <Button asChild>
            <Link href="/publicaciones/nueva">
              <Plus className="h-4 w-4" />
              Nueva vacante
            </Link>
          </Button>
        )}
      </div>

      {aviso && (
        <p role={aviso.tipo === "ok" ? "status" : "alert"} className={cn("text-sm", aviso.tipo === "ok" ? "text-emerald-500" : "text-destructive")}>
          {aviso.texto}
        </p>
      )}

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Contador label="Publicadas" valor={cantidadEn("Publicada")} detalle="reciben postulaciones" className="text-emerald-500" />
        <Contador label="Pausadas" valor={cantidadEn("Pausada")} detalle="no admiten nuevas ramas" className="text-amber-500" />
        <Contador label="Vencidas" valor={cantidadEn("Vencida")} detalle="pueden renovarse" className="text-red-400" />
        <Contador label="Postulaciones recibidas" valor={postulaciones} detalle="en vacantes activas" className="text-blue-400" />
      </dl>

      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">Filtrar por estado</legend>
        <Filtro activo={filtro === null} onClick={() => setFiltro(null)}>
          Todas · {items.length}
        </Filtro>
        {VACANTE_ESTADOS.map((estado) => (
          <Filtro key={estado} activo={filtro === estado} onClick={() => setFiltro(estado)}>
            {estado} · {cantidadEn(estado)}
          </Filtro>
        ))}
      </fieldset>

      {visibles.length === 0 ? (
        <p className="rounded-lg border border-border bg-card p-10 text-center text-sm text-muted-foreground">
          {items.length === 0 ? "Todavía no creaste ninguna vacante" : "No tenés vacantes en este estado"}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full min-w-3xl text-left text-sm">
            <thead className="border-b border-border text-[11px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Vacante</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 font-medium">Tecnologías</th>
                <th className="px-4 py-3 font-medium">Ramas</th>
                <th className="px-4 py-3 font-medium">Vence</th>
                <th className="px-4 py-3 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visibles.map((vacante) => (
                <tr key={vacante.id} className={cn(vacante.estado === "Cerrada" && "opacity-60")}>
                  <td className="px-4 py-3">
                    {vacante.estado === "Borrador" ? (
                      <span className="font-medium text-foreground">{vacante.titulo}</span>
                    ) : (
                      <Link href={`/vacantes/${vacante.id}`} className="font-medium text-foreground hover:underline">
                        {vacante.titulo}
                      </Link>
                    )}
                    <p className="text-xs text-muted-foreground">{[vacante.modalidad, vacante.seniority].filter(Boolean).join(" · ")}</p>
                  </td>
                  <td className="px-4 py-3">{vacante.estado && <VacanteEstadoBadge estado={vacante.estado} />}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {vacante.tecnologiasRequeridas.map((tecnologia) => (
                        <TecnologiaChip key={tecnologia}>{tecnologia}</TecnologiaChip>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-semibold">{vacante.estado === "Borrador" ? "—" : vacante.ramas}</td>
                  <td className="px-4 py-3">
                    <Vencimiento vacante={vacante} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <AccionesVacante vacante={vacante} pending={cambiarEstado.isPending} onCambio={handleCambio} onDialogo={abrirDialogo} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {dialogo?.tipo === "candidato" && <AgregarCandidatoDialog vacante={dialogo.vacante} onClose={cerrarDialogo} />}
      {dialogo?.tipo === "cerrar" && <CerrarVacanteDialog vacante={dialogo.vacante} onClose={cerrarDialogo} onDone={terminarDialogo} />}
      {dialogo?.tipo === "descartar" && <DescartarVacanteDialog vacante={dialogo.vacante} onClose={cerrarDialogo} onDone={terminarDialogo} />}
      {dialogo?.tipo === "renovar" && <RenovarVacanteDialog vacante={dialogo.vacante} onClose={cerrarDialogo} onDone={terminarDialogo} />}
    </div>
  );
}

function Contador({ label, valor, detalle, className }: { label: string; valor: number; detalle: string; className: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd>
        <span className={cn("text-2xl font-bold", className)}>{valor}</span>
        <span className="mt-1 block text-[11px] text-muted-foreground">{detalle}</span>
      </dd>
    </div>
  );
}

function Filtro({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1 text-xs transition-colors",
        activo ? "border-primary/50 bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:bg-secondary",
      )}
    >
      {children}
    </button>
  );
}

function Vencimiento({ vacante: { estado, fechaVencimiento } }: { vacante: MiPublicacion }) {
  if (estado === "Cerrada") return <>—</>;
  if (fechaVencimiento === null) return <span className="text-muted-foreground">Sin definir</span>;
  if (estado === "Vencida") return <span className="text-red-400">Venció {formatearDia(fechaVencimiento)}</span>;

  return <>{formatearDia(fechaVencimiento)}</>;
}

interface AccionesVacanteProps {
  vacante: MiPublicacion;
  pending: boolean;
  onCambio: (accion: "pausar" | "reanudar", vacante: MiPublicacion) => void;
  onDialogo: (tipo: Dialogo, vacante: MiPublicacion) => void;
}

/** Only what the state allows: the API refuses the rest. */
function AccionesVacante({ vacante, pending, onCambio, onDialogo }: AccionesVacanteProps) {
  const { canDo } = usePermissions();
  const { estado, titulo } = vacante;

  if (estado === "Cerrada") return <span className="text-xs text-muted-foreground">Estado final</span>;

  if (estado === "Borrador") {
    return (
      <>
        {canDo("updateVacante") && (
          <Button asChild variant="outline" size="sm">
            <Link href={`/publicaciones/${vacante.id}/editar`} aria-label={`Editar ${titulo}`}>
              Editar
            </Link>
          </Button>
        )}
        {canDo("discardVacante") && <BotonAccion label="Descartar" titulo={titulo} onClick={() => onDialogo("descartar", vacante)} />}
      </>
    );
  }

  return (
    <>
      {estado === "Publicada" && canDo("addCandidate") && <BotonAccion label="Agregar candidato" titulo={titulo} onClick={() => onDialogo("candidato", vacante)} />}
      {estado === "Publicada" && canDo("pauseVacante") && <BotonAccion label="Pausar" titulo={titulo} disabled={pending} onClick={() => onCambio("pausar", vacante)} />}
      {estado === "Pausada" && canDo("resumeVacante") && <BotonAccion label="Reanudar" titulo={titulo} disabled={pending} onClick={() => onCambio("reanudar", vacante)} />}
      {estado === "Vencida" && canDo("renewVacante") && <BotonAccion label="Renovar" titulo={titulo} onClick={() => onDialogo("renovar", vacante)} />}
      {canDo("closeVacante") && <BotonAccion label="Cerrar" titulo={titulo} onClick={() => onDialogo("cerrar", vacante)} />}
    </>
  );
}

function BotonAccion({ label, titulo, disabled, onClick }: { label: string; titulo: string; disabled?: boolean; onClick: () => void }) {
  return (
    <Button type="button" variant="outline" size="sm" aria-label={`${label} ${titulo}`} disabled={disabled} onClick={onClick}>
      {label}
    </Button>
  );
}
