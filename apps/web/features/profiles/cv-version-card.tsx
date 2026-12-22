"use client";

import { Archive, ArchiveRestore, Download, FileText, GitBranch, Loader2, Pencil, TrendingUp, UploadCloud } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useDownloadCvFile } from "@/hooks/use-download-cv-file";
import { usePermissions } from "@/hooks/use-permissions";
import { useSetOutputProfile } from "@/hooks/use-set-output-profile";
import { useUnarchiveCvVersion } from "@/hooks/use-unarchive-cv-version";
import { useUploadCv } from "@/hooks/use-upload-cv";
import { type CvVersion, EResult, type TResult } from "@/models";
import { esUtilizable } from "@/utilities/cv-version.utility";
import { saveAs } from "@/utilities/save-file.utility";
import { cn } from "@/utilities/tailwind.utility";

export function interviewRate(version: CvVersion): number {
  return version.rendimiento.applications > 0 ? Math.round((version.rendimiento.interviews / version.rendimiento.applications) * 100) : 0;
}

interface CvVersionCardProps {
  version: CvVersion;
  isBest: boolean;
  onEdit: () => void;
  onArchive: () => void;
}

/** One version and what may be done with it; an archived one can only be unarchived or opened. */
export function CvVersionCard({ version, isBest, onEdit, onArchive }: CvVersionCardProps) {
  const uploadCv = useUploadCv();
  const downloadCvFile = useDownloadCvFile();
  const unarchive = useUnarchiveCvVersion();
  const setOutputProfile = useSetOutputProfile();
  const { canDo } = usePermissions();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | undefined>();

  const { archivoNombre, rendimiento } = version;
  const rate = interviewRate(version);
  const isOutputProfile = version.estado === "seleccionado_salida";
  const isArchived = version.estado === "archivado";
  const isUsed = rendimiento.applications > 0;

  const showError = (result: TResult<unknown>) => {
    if (result.type === EResult.ERROR) {
      setError(result.value.getUserMessage());
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    setError(undefined);
    uploadCv.mutate({ id: version.id, file }, { onSuccess: showError });
  };

  const handleDownload = (name: string) => {
    setError(undefined);
    downloadCvFile.mutate(version.id, {
      onSuccess: (result) => {
        showError(result);

        if (result.type === EResult.SUCCESS) {
          saveAs(result.value, name);
        }
      },
    });
  };

  return (
    <Card data-testid="cv-version" className={cn(isBest && "border-primary/40")}>
      <CardContent className="p-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-secondary">
              <FileText className="h-4 w-4 text-primary" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 xl:flex-nowrap">
                <p className="min-w-0 wrap-break-word text-sm font-semibold text-foreground">{version.name}</p>
                {isBest && <span className="rounded bg-primary/20 px-1.5 py-0.5 font-semibold text-[10px] text-primary">BEST</span>}
                {isOutputProfile && <span className="rounded bg-blue-400/20 px-1.5 py-0.5 font-semibold text-[10px] text-blue-400">SALIDA</span>}
              </div>
              <p className="text-muted-foreground text-xs">Creado {new Date(version.createdAt).toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" })}</p>
            </div>
          </div>
          <span className="rounded bg-secondary px-2 py-1 font-mono text-muted-foreground text-xs">{version.focus}</span>
        </div>

        {isUsed ? (
          <>
            <div className="mb-1.5 grid grid-cols-3 gap-2 sm:gap-3">
              <div className="rounded-md bg-secondary p-2 text-center sm:p-2.5">
                <p className="font-bold text-base text-foreground sm:text-lg">{rendimiento.applications}</p>
                <p className="text-[10px] text-muted-foreground">Aplicaciones</p>
              </div>
              <div className="rounded-md bg-secondary p-2 text-center sm:p-2.5">
                <p className="font-bold text-base text-foreground sm:text-lg">{rendimiento.interviews}</p>
                <p className="text-[10px] text-muted-foreground">Entrevistas</p>
              </div>
              <div className="rounded-md bg-secondary p-2 text-center sm:p-2.5">
                <p className="font-bold text-base text-blue-400 sm:text-lg">{rate}%</p>
                <p className="text-[10px] text-muted-foreground">ROI</p>
              </div>
            </div>
            <p className="mb-4 text-[10px] text-muted-foreground">Un test aprobado cuenta como entrevista.</p>

            <div className="mb-4">
              <div className="mb-1 flex justify-between text-[11px] text-muted-foreground">
                <span>Tasa de entrevistas</span>
                <span className="font-mono">{rate}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                <div className="h-full rounded-full bg-blue-400 transition-all" style={{ width: `${rate}%` }} />
              </div>
            </div>
          </>
        ) : (
          // Without applications there is no rate to show: a 0% would read as a bad one (RF_Core_11).
          <p className="mb-4 rounded-md bg-secondary p-2.5 text-center text-muted-foreground text-xs">Sin aplicaciones registradas</p>
        )}

        {error && (
          <p role="alert" className="mb-3 text-destructive text-xs">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 border-border/50 border-t pt-3">
          {isArchived && canDo("unarchiveCvVersion") && (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 text-xs"
              disabled={unarchive.isPending}
              onClick={() => {
                setError(undefined);
                unarchive.mutate(version.id, { onSuccess: showError });
              }}
            >
              {unarchive.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArchiveRestore className="h-3.5 w-3.5" />}
              Desarchivar
            </Button>
          )}
          {!isArchived && canDo("updateCvVersion") && (
            <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={onEdit}>
              <Pencil className="h-3.5 w-3.5" />
              Editar
            </Button>
          )}
          {archivoNombre && canDo("viewCvFile") && (
            <Button variant="outline" size="sm" className="gap-1.5 text-xs" disabled={downloadCvFile.isPending} onClick={() => handleDownload(archivoNombre)}>
              {downloadCvFile.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              Ver archivo
            </Button>
          )}
          {!isArchived && !isUsed && canDo("uploadCv") && (
            <>
              <input ref={fileInputRef} type="file" accept=".pdf,.docx" className="hidden" onChange={handleFileChange} />
              <Button variant="outline" size="sm" className="gap-1.5 text-xs" disabled={uploadCv.isPending} onClick={() => fileInputRef.current?.click()}>
                {uploadCv.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UploadCloud className="h-3.5 w-3.5" />}
                {archivoNombre ? "Reemplazar archivo" : "Subir archivo"}
              </Button>
            </>
          )}
          {!isArchived && (
            <Button asChild variant="outline" size="sm" className="gap-1.5 text-xs">
              <Link href={`/branches?cvVersion=${version.id}`}>
                <GitBranch className="h-3.5 w-3.5" />
                Ver ramas
              </Link>
            </Button>
          )}
          {esUtilizable(version) && canDo("archiveCvVersion") && (
            <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={onArchive}>
              <Archive className="h-3.5 w-3.5" />
              Archivar
            </Button>
          )}
          {!isArchived && !isOutputProfile && canDo("setOutputProfile") && (
            <Button
              variant="outline"
              size="sm"
              className="ml-auto gap-1.5 text-xs"
              disabled={!esUtilizable(version) || setOutputProfile.isPending}
              onClick={() => setOutputProfile.mutate(version.id)}
            >
              {setOutputProfile.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <TrendingUp className="h-3.5 w-3.5" />}
              Establecer como salida
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
