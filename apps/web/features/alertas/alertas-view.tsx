"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { TecnologiaChip } from "@/components/tecnologia-chip";
import { Button } from "@/components/ui/button";
import { useCambiarEstadoSuscripcion } from "@/hooks/use-cambiar-estado-suscripcion";
import { useCoincidencias } from "@/hooks/use-coincidencias";
import { useEliminarSuscripcion } from "@/hooks/use-eliminar-suscripcion";
import { usePermissions } from "@/hooks/use-permissions";
import { useSuscripciones } from "@/hooks/use-suscripciones";
import { type CriteriosBusqueda, EResult, type SuscripcionItem } from "@/models";
import { cn } from "@/utilities/tailwind.utility";
import { AlertaForm } from "./alerta-form";

type Aviso = { tipo: "creada"; criterios: CriteriosBusqueda } | { tipo: "ok" | "error"; texto: string };

export function AlertasView() {
  const { data: result } = useSuscripciones();
  const cambiarEstado = useCambiarEstadoSuscripcion();
  const eliminar = useEliminarSuscripcion();
  const { canDo } = usePermissions();
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [aEliminar, setAEliminar] = useState<SuscripcionItem | null>(null);
  const [errorEliminar, setErrorEliminar] = useState<string | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);

  if (!result) {
    return <div className="p-6 text-sm text-muted-foreground">Cargando alertas…</div>;
  }

  if (result.type === EResult.ERROR) {
    return <div className="p-6 text-sm text-destructive">{result.value.getUserMessage()}</div>;
  }

  const { items, activas, maximo } = result.value;
  const editando = items.find(({ id }) => id === editandoId);
  const puedeUsarFormulario = editando ? canDo("updateSuscripcion") : canDo("createSuscripcion");

  const editar = (id: string) => {
    setAviso(null);
    setEditandoId(id);
  };

  const handleEstado = async ({ id, estado }: SuscripcionItem) => {
    setAviso(null);
    const cambio = await cambiarEstado.mutateAsync({ id, activar: estado === "Pausada" });

    if (cambio.type === EResult.ERROR) {
      setAviso({ tipo: "error", texto: cambio.value.getUserMessage() });
    }
  };

  const cerrarEliminar = () => {
    setAEliminar(null);
    setErrorEliminar(null);
  };

  const handleEliminar = async (id: string) => {
    const eliminada = await eliminar.mutateAsync(id);

    if (eliminada.type === EResult.ERROR) {
      setErrorEliminar(eliminada.value.getUserMessage());
      return;
    }

    cerrarEliminar();
    if (editandoId === id) setEditandoId(null);
    setAviso({ tipo: "ok", texto: "Alerta eliminada" });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Mis Alertas</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">Recibí un aviso cuando se publique una vacante que coincida con tus intereses</p>
        </div>
        <p className="rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground">
          <strong className="text-foreground">
            {activas} de {maximo}
          </strong>{" "}
          alertas activas
        </p>
      </div>

      {aviso?.tipo === "creada" && <AlertaCreada criterios={aviso.criterios} />}
      {aviso?.tipo === "ok" && (
        <p role="status" className="text-sm text-emerald-500">
          {aviso.texto}
        </p>
      )}
      {aviso?.tipo === "error" && (
        <p role="alert" className="text-destructive text-sm">
          {aviso.texto}
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        <ul className="space-y-3 lg:col-span-2">
          {items.length === 0 && <li className="rounded-lg border border-border bg-card p-10 text-center text-sm text-muted-foreground">Todavía no creaste ninguna alerta</li>}
          {items.map((alerta) => (
            <li key={alerta.id}>
              <AlertaCard
                alerta={alerta}
                pending={cambiarEstado.isPending}
                onEstado={() => handleEstado(alerta)}
                onEditar={() => editar(alerta.id)}
                onEliminar={() => setAEliminar(alerta)}
              />
            </li>
          ))}
        </ul>

        {puedeUsarFormulario && (
          <AlertaForm
            key={editando?.id ?? "nueva"}
            alerta={editando}
            limiteAlcanzado={activas >= maximo}
            maximo={maximo}
            onCancelar={() => setEditandoId(null)}
            onEditar={editar}
            onGuardada={(criterios) => {
              setAviso(editando ? { tipo: "ok", texto: "Alerta actualizada" } : { tipo: "creada", criterios });
              setEditandoId(null);
            }}
          />
        )}
      </div>

      {aEliminar && (
        <ConfirmDialog
          title="Eliminar alerta"
          description={`Vas a dejar de recibir avisos de ${aEliminar.tecnologias.join(", ")}. Las notificaciones que ya recibiste se conservan.`}
          confirmLabel="Eliminar alerta"
          pending={eliminar.isPending}
          error={errorEliminar}
          onConfirm={() => handleEliminar(aEliminar.id)}
          onClose={cerrarEliminar}
        />
      )}
    </div>
  );
}

function AlertaCreada({ criterios }: { criterios: CriteriosBusqueda }) {
  const { data } = useCoincidencias(criterios);
  const cantidad = data?.type === EResult.SUCCESS ? data.value.cantidad : undefined;

  return (
    <p role="status" className="text-sm text-emerald-500">
      Alerta creada.
      {cantidad !== undefined && (cantidad === 1 ? " Hoy hay 1 vacante publicada que coincide." : ` Hoy hay ${cantidad} vacantes publicadas que coinciden.`)}
    </p>
  );
}

interface AlertaCardProps {
  alerta: SuscripcionItem;
  pending: boolean;
  onEstado: () => void;
  onEditar: () => void;
  onEliminar: () => void;
}

function AlertaCard({ alerta, pending, onEstado, onEditar, onEliminar }: AlertaCardProps) {
  const { canDo } = usePermissions();
  const { tecnologias, modalidad, seniority, estado, fechaCreacion, vacantesNotificadas } = alerta;
  const activa = estado === "Activa";
  const nombre = tecnologias.join(", ");
  const creada = new Date(fechaCreacion).toLocaleDateString("es-AR", { day: "numeric", month: "short" });

  return (
    <div className={cn("flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-4", !activa && "opacity-70")}>
      <div className="min-w-0 flex-1 basis-full space-y-1 sm:basis-0">
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          {tecnologias.map((tecnologia) => (
            <TecnologiaChip key={tecnologia}>{tecnologia}</TecnologiaChip>
          ))}
          <span>
            {modalidad ?? "Cualquier modalidad"} · {seniority ?? "Cualquier seniority"}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          {activa
            ? `Creada el ${creada} · ${vacantesNotificadas === 1 ? "1 vacante notificada" : `${vacantesNotificadas} vacantes notificadas`}`
            : "Pausada · no genera notificaciones"}
        </p>
      </div>
      {canDo(activa ? "pauseSuscripcion" : "activateSuscripcion") && (
        <label className={cn("flex items-center gap-2 text-xs", activa ? "text-emerald-500" : "text-muted-foreground")}>
          <input type="checkbox" checked={activa} disabled={pending} onChange={onEstado} aria-label={`Alerta activa: ${nombre}`} />
          {estado}
        </label>
      )}
      {canDo("updateSuscripcion") && (
        <Button variant="outline" size="sm" aria-label={`Editar alerta ${nombre}`} onClick={onEditar}>
          <Pencil className="h-3.5 w-3.5" />
        </Button>
      )}
      {canDo("deleteSuscripcion") && (
        <Button variant="outline" size="sm" aria-label={`Eliminar alerta ${nombre}`} onClick={onEliminar}>
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
}
