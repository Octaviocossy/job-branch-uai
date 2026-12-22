"use client";

import Link from "next/link";
import { useState } from "react";
import { TecnologiaChip } from "@/components/tecnologia-chip";
import { Button } from "@/components/ui/button";
import { usePermissions } from "@/hooks/use-permissions";
import { useVacante } from "@/hooks/use-vacante";
import { EResult, type VacanteDetalle } from "@/models";
import { formatearDia } from "@/utilities/date.utility";
import { PostularseDialog } from "./postularse-dialog";
import { VacanteEstadoBadge } from "./vacante-estado-badge";

export function VacanteDetailView({ id }: { id: string }) {
  const { data: result } = useVacante(id);

  if (!result) {
    return <div className="p-6 text-sm text-muted-foreground">Cargando vacante…</div>;
  }

  if (result.type === EResult.ERROR) {
    return <div className="p-6 text-sm text-destructive">{result.value.getUserMessage()}</div>;
  }

  return <VacanteDetail vacante={result.value} />;
}

function VacanteDetail({ vacante }: { vacante: VacanteDetalle }) {
  const { canDo } = usePermissions();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [enviada, setEnviada] = useState(false);

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-60 space-y-1">
          <div className="flex flex-wrap items-center gap-3 xl:flex-nowrap">
            <h1 className="min-w-0 wrap-break-word text-xl font-semibold text-foreground">{vacante.titulo}</h1>
            {vacante.estado && <VacanteEstadoBadge estado={vacante.estado} />}
          </div>
          <p className="text-sm text-muted-foreground">{[vacante.empresa, vacante.modalidad, vacante.seniority].filter(Boolean).join(" · ")}</p>
          <p className="text-xs text-muted-foreground">Publicada por {vacante.recruiterNombre}</p>
        </div>

        {vacante.ramaPropiaId ? (
          <Button asChild variant="outline">
            <Link href={`/branches/${vacante.ramaPropiaId}`}>Ver mi postulación</Link>
          </Button>
        ) : (
          vacante.admiteRamas && canDo("applyToVacante") && <Button onClick={() => setDialogOpen(true)}>Postularme</Button>
        )}
      </div>

      {enviada && (
        <p role="status" className="text-sm text-emerald-500">
          Te postulaste a esta vacante. Ya podés seguir el proceso en tus ramas.
        </p>
      )}

      {!vacante.admiteRamas && (
        <p className="rounded-md border border-amber-400/20 bg-amber-400/10 px-4 py-3 text-sm text-amber-500">Esta vacante no admite nuevas postulaciones.</p>
      )}

      <section className="space-y-4 rounded-lg border border-border bg-card p-5">
        <div className="flex flex-wrap gap-1.5">
          {vacante.tecnologiasRequeridas.map((tecnologia) => (
            <TecnologiaChip key={tecnologia}>{tecnologia}</TecnologiaChip>
          ))}
        </div>
        <p className="whitespace-pre-wrap wrap-break-word text-sm leading-relaxed text-foreground">{vacante.descripcion}</p>
        {vacante.fechaVencimiento && vacante.admiteRamas && <p className="text-xs text-muted-foreground">Recibe postulaciones hasta el {formatearDia(vacante.fechaVencimiento)}</p>}
      </section>

      {dialogOpen && (
        <PostularseDialog
          vacante={vacante}
          onClose={() => setDialogOpen(false)}
          onDone={() => {
            setDialogOpen(false);
            setEnviada(true);
          }}
        />
      )}
    </div>
  );
}
