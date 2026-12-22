"use client";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { useArchiveCvVersion } from "@/hooks/use-archive-cv-version";
import { type CvVersion, EResult } from "@/models";

interface ArchiveCvVersionDialogProps {
  version: CvVersion;
  onClose: () => void;
}

const CONSECUENCIA = "No se va a poder usar en nuevas postulaciones. Su historial se conserva.";
const SIN_PERFIL_SALIDA = "Es tu perfil de salida: los reclutadores no van a poder elegirte hasta que definas otro.";

export function ArchiveCvVersionDialog({ version, onClose }: ArchiveCvVersionDialogProps) {
  const archive = useArchiveCvVersion();

  const archivar = () => {
    archive.mutate(version.id, {
      onSuccess: (result) => {
        if (result.type === EResult.SUCCESS) {
          onClose();
        }
      },
    });
  };

  return (
    <ConfirmDialog
      title="Archivar versión"
      description={version.esPerfilSalida ? `${CONSECUENCIA} ${SIN_PERFIL_SALIDA}` : CONSECUENCIA}
      confirmLabel={archive.isPending ? "Archivando…" : "Archivar"}
      pending={archive.isPending}
      error={archive.data?.type === EResult.ERROR ? archive.data.value.getUserMessage() : null}
      onConfirm={archivar}
      onClose={onClose}
    />
  );
}
