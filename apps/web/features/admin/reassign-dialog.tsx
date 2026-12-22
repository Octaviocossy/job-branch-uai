"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { useReassignBranch } from "@/hooks/use-reassign-branch";
import { useRecruiters } from "@/hooks/use-recruiters";
import { type BranchSummary, EResult, type ReassignBranchInput, reassignBranchSchema } from "@/models";

interface ReassignDialogProps {
  branch: BranchSummary;
  onClose: () => void;
}

/** Hands a published branch to any Recruiter but the one who has it. */
export function ReassignDialog({ branch, onClose }: ReassignDialogProps) {
  const { data: recruiters } = useRecruiters();
  const reassign = useReassignBranch();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(reassignBranchSchema), defaultValues: { recruiterId: "" } });

  const opciones = recruiters?.type === EResult.SUCCESS ? recruiters.value.items.filter(({ usuarioId }) => usuarioId !== branch.responsable?.usuarioId) : [];
  const error = [recruiters, reassign.data].find((result) => result?.type === EResult.ERROR);

  const reasignar = (input: ReassignBranchInput) => {
    reassign.mutate(
      { id: branch.id, input },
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
          <DialogTitle>Reasignar responsable</DialogTitle>
          <DialogDescription>El cambio queda registrado en el historial.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(reasignar)} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="reassign-recruiter">Nuevo responsable</Label>
            <NativeSelect id="reassign-recruiter" required aria-invalid={Boolean(errors.recruiterId)} {...register("recruiterId")}>
              <option value="">{recruiters ? "Elegí un reclutador" : "Cargando reclutadores…"}</option>
              {opciones.map(({ usuarioId, nombre, email }) => (
                <option key={usuarioId} value={usuarioId}>
                  {nombre} ({email})
                </option>
              ))}
            </NativeSelect>
            {errors.recruiterId && <p className="text-destructive text-xs">{errors.recruiterId.message}</p>}
          </div>

          {error?.type === EResult.ERROR && (
            <p role="alert" className="text-destructive text-sm">
              {error.value.getUserMessage()}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={reassign.isPending}>
              {reassign.isPending ? "Reasignando…" : "Reasignar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
