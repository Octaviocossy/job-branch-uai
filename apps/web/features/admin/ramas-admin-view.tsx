"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ArchivedBadge, StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ReassignDialog } from "@/features/admin/reassign-dialog";
import { useAllBranches } from "@/hooks/use-all-branches";
import { usePermissions } from "@/hooks/use-permissions";
import { useReactivateBranch } from "@/hooks/use-reactivate-branch";
import { type BranchSummary, EResult } from "@/models";
import { formatearDia } from "@/utilities/date.utility";
import { cn } from "@/utilities/tailwind.utility";

const FILTROS = ["Activas", "Archivadas", "Todas"] as const;

type Filtro = (typeof FILTROS)[number];

const ENTRA_EN: Record<Filtro, (branch: BranchSummary) => boolean> = {
  Activas: ({ archived }) => !archived,
  Archivadas: ({ archived }) => archived,
  Todas: () => true,
};

/** Every branch of both kinds. The Administrador is party to none, so none of them links to its detail. */
export function RamasAdminView() {
  const { data, isLoading } = useAllBranches();

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="font-semibold text-foreground text-xl">Ramas</h1>
        <p className="mt-0.5 text-muted-foreground text-sm">Reasigná el responsable de una postulación publicada o reactivá una archivada.</p>
      </div>

      {isLoading && <p className="text-muted-foreground text-sm">Cargando ramas…</p>}

      {!isLoading && data?.type === EResult.ERROR && <p className="text-destructive text-sm">{data.value.getUserMessage()}</p>}

      {!isLoading && data?.type === EResult.SUCCESS && <ListaDeRamas ramas={data.value.items} />}
    </div>
  );
}

function ListaDeRamas({ ramas }: { ramas: BranchSummary[] }) {
  const [filtro, setFiltro] = useState<Filtro>("Activas");
  const [aReasignar, setAReasignar] = useState<BranchSummary | null>(null);
  const [aReactivar, setAReactivar] = useState<BranchSummary | null>(null);
  const visibles = ramas.filter(ENTRA_EN[filtro]);

  return (
    <>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">Filtrar ramas</legend>
        {FILTROS.map((opcion) => (
          <button
            key={opcion}
            type="button"
            aria-pressed={filtro === opcion}
            onClick={() => setFiltro(opcion)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs transition-colors",
              filtro === opcion ? "border-primary/50 bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:bg-secondary",
            )}
          >
            {opcion}
          </button>
        ))}
      </fieldset>

      {visibles.length === 0 ? (
        <p className="rounded-lg border border-border bg-card p-10 text-center text-muted-foreground text-sm">No hay ramas para mostrar.</p>
      ) : (
        <ul className="space-y-3">
          {visibles.map((rama) => (
            <li key={rama.id}>
              <RamaCard rama={rama} onReasignar={setAReasignar} onReactivar={setAReactivar} />
            </li>
          ))}
        </ul>
      )}

      {aReasignar && <ReassignDialog branch={aReasignar} onClose={() => setAReasignar(null)} />}
      {aReactivar && <ReactivarDialog branch={aReactivar} onClose={() => setAReactivar(null)} />}
    </>
  );
}

interface RamaCardProps {
  rama: BranchSummary;
  onReasignar: (rama: BranchSummary) => void;
  onReactivar: (rama: BranchSummary) => void;
}

function RamaCard({ rama, onReasignar, onReactivar }: RamaCardProps) {
  const { canDo } = usePermissions();
  const { company, role, status, archived, postulante, responsable, lastUpdated } = rama;
  const nombreAccesible = `${role} en ${company}, de ${postulante.nombre}`;

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-40 wrap-break-word">
          <CardTitle className="text-base">{role}</CardTitle>
          <p className="text-muted-foreground text-sm">{company}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <StatusBadge status={status} size="sm" />
          {archived && <ArchivedBadge size="sm" />}
        </div>
      </CardHeader>
      <CardContent className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 space-y-0.5 wrap-break-word text-muted-foreground text-sm">
          <p>
            Postulante: <span className="text-foreground">{postulante.nombre}</span>
          </p>
          <p>{responsable ? `A cargo de ${responsable.nombre}` : "Postulación externa"}</p>
          <p className="text-xs">Última actualización: {formatearDia(lastUpdated)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {/* Only a published branch has a responsible Recruiter to change. */}
          {responsable && !archived && canDo("reassignBranch") && (
            <Button type="button" variant="outline" size="sm" aria-label={`Reasignar ${nombreAccesible}`} onClick={() => onReasignar(rama)}>
              Reasignar
            </Button>
          )}
          {archived && canDo("reactivateBranch") && (
            <Button type="button" variant="outline" size="sm" aria-label={`Reactivar ${nombreAccesible}`} onClick={() => onReactivar(rama)}>
              Reactivar
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function ReactivarDialog({ branch, onClose }: { branch: BranchSummary; onClose: () => void }) {
  const reactivate = useReactivateBranch();

  const reactivar = () => {
    reactivate.mutate(branch.id, {
      onSuccess: (result) => {
        if (result.type === EResult.SUCCESS) {
          onClose();
        }
      },
    });
  };

  return (
    <ConfirmDialog
      title="Reactivar postulación"
      description="Vuelve a los tableros con su historial intacto."
      confirmLabel={reactivate.isPending ? "Reactivando…" : "Reactivar"}
      pending={reactivate.isPending}
      error={reactivate.data?.type === EResult.ERROR ? reactivate.data.value.getUserMessage() : null}
      onConfirm={reactivar}
      onClose={onClose}
    />
  );
}
