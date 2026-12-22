"use client";

import { Plus, Star } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ArchiveCvVersionDialog } from "@/features/profiles/archive-cv-version-dialog";
import { CvVersionCard, interviewRate } from "@/features/profiles/cv-version-card";
import { CvVersionDialog } from "@/features/profiles/cv-version-dialog";
import { useCvVersions } from "@/hooks/use-cv-versions";
import { usePermissions } from "@/hooks/use-permissions";
import { type CvVersion, EResult } from "@/models";

function findBestPerformer(versions: CvVersion[]): CvVersion | undefined {
  const withApplications = versions.filter((version) => version.rendimiento.applications > 0);

  if (withApplications.length === 0) {
    return undefined;
  }

  return [...withApplications].sort((a, b) => interviewRate(b) - interviewRate(a))[0];
}

export function ProfilesView() {
  const { data, isLoading } = useCvVersions();
  const { canDo } = usePermissions();
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-semibold text-foreground text-xl">Perfiles CV</h1>
          <p className="mt-0.5 text-muted-foreground text-sm">Gestiona y versiona tus distintas configuraciones de perfil</p>
        </div>
        {canDo("createCvVersion") && (
          <Button size="sm" className="gap-2" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Nueva Versión
          </Button>
        )}
      </div>

      {isLoading && <p className="text-muted-foreground text-sm">Cargando perfiles…</p>}

      {!isLoading && data?.type === EResult.ERROR && <p className="text-destructive text-sm">{data.value.getUserMessage()}</p>}

      {!isLoading && data?.type === EResult.SUCCESS && <ProfilesList versions={data.value} />}

      {createOpen && <CvVersionDialog onClose={() => setCreateOpen(false)} />}
    </div>
  );
}

function ProfilesList({ versions }: { versions: CvVersion[] }) {
  const [aEditar, setAEditar] = useState<CvVersion | null>(null);
  const [aArchivar, setAArchivar] = useState<CvVersion | null>(null);
  const vigentes = versions.filter(({ estado }) => estado !== "archivado");
  const archivadas = versions.filter(({ estado }) => estado === "archivado");
  const bestPerformer = findBestPerformer(vigentes);

  const card = (version: CvVersion) => (
    <CvVersionCard key={version.id} version={version} isBest={version.id === bestPerformer?.id} onEdit={() => setAEditar(version)} onArchive={() => setAArchivar(version)} />
  );

  return (
    <>
      {bestPerformer && (
        <div className="flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/10 px-4 py-3">
          <Star className="h-4 w-4 shrink-0 text-primary" />
          <div className="min-w-0 wrap-break-word">
            <span className="font-semibold text-primary text-sm">Mejor rendimiento: </span>
            <span className="text-foreground text-sm">{bestPerformer.name}</span>
            <span className="ml-2 text-muted-foreground text-xs">— {interviewRate(bestPerformer)}% tasa de entrevistas</span>
          </div>
        </div>
      )}

      {versions.length === 0 && <p className="text-muted-foreground text-sm">Todavía no tenés versiones de CV. Creá la primera.</p>}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{vigentes.map(card)}</div>

      {archivadas.length > 0 && (
        <section aria-labelledby="perfiles-archivados" className="space-y-3">
          <h2 id="perfiles-archivados" className="font-semibold text-muted-foreground text-sm">
            Archivadas
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{archivadas.map(card)}</div>
        </section>
      )}

      {aEditar && <CvVersionDialog version={aEditar} onClose={() => setAEditar(null)} />}
      {aArchivar && <ArchiveCvVersionDialog version={aArchivar} onClose={() => setAArchivar(null)} />}
    </>
  );
}
