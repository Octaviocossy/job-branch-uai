"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AVISO_TEXTO_PRIVADO } from "@/features/branches/aviso-texto-privado";
import { useArchiveApplication } from "@/hooks/use-archive-application";
import { type Application, type ArchiveApplicationInput, archiveApplicationSchema, EResult } from "@/models";

interface ArchiveBranchDialogProps {
  app: Application;
  onClose: () => void;
}

/** Archiving is confirmed with a reason, which stays in the branch's history. */
export function ArchiveBranchDialog({ app, onClose }: ArchiveBranchDialogProps) {
  const archive = useArchiveApplication();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(archiveApplicationSchema), defaultValues: { motivo: "" } });

  const archivar = (input: ArchiveApplicationInput) => {
    archive.mutate(
      { id: app.id, input },
      {
        onSuccess: (result) => {
          if (result.type === EResult.SUCCESS) {
            onClose();
          }
        },
      },
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Archivar postulación</DialogTitle>
          <DialogDescription>Sale de los tableros y conserva su historial.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(archivar)} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="archive-motivo">Motivo</Label>
            <Textarea id="archive-motivo" rows={3} required aria-invalid={Boolean(errors.motivo)} {...register("motivo")} />
            {errors.motivo && <p className="text-destructive text-xs">{errors.motivo.message}</p>}
            {app.responsable && <p className="text-muted-foreground text-xs">{AVISO_TEXTO_PRIVADO}</p>}
          </div>

          {archive.data?.type === EResult.ERROR && (
            <p role="alert" className="text-destructive text-sm">
              {archive.data.value.getUserMessage()}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={archive.isPending}>
              {archive.isPending ? "Archivando…" : "Archivar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
