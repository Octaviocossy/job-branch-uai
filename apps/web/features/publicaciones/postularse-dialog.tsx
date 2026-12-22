"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { useCvVersions } from "@/hooks/use-cv-versions";
import { usePostularse } from "@/hooks/use-postularse";
import { EResult, type VacanteDetalle } from "@/models";
import { esUtilizable, perfilInicial } from "@/utilities/cv-version.utility";

interface PostularseDialogProps {
  vacante: VacanteDetalle;
  onClose: () => void;
  onDone: () => void;
}

export function PostularseDialog({ vacante, onClose, onDone }: PostularseDialogProps) {
  const { data: result } = useCvVersions();
  const postularse = usePostularse(vacante.id);
  const [elegida, setElegida] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const versiones = result?.type === EResult.SUCCESS ? result.value.filter(esUtilizable) : [];
  const cvVersionId = elegida ?? perfilInicial(versiones)?.id;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!cvVersionId) return;

    setError(null);
    const postulacion = await postularse.mutateAsync(cvVersionId);

    if (postulacion.type === EResult.SUCCESS) {
      onDone();
      return;
    }

    setError(postulacion.value.getUserMessage());
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Postularme a {vacante.titulo}</DialogTitle>
          <DialogDescription>Se crea una rama con el proceso, visible para vos y para quien publicó la vacante.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {!result && <p className="text-sm text-muted-foreground">Cargando versiones de CV…</p>}
          {result?.type === EResult.ERROR && <p className="text-destructive text-sm">{result.value.getUserMessage()}</p>}
          {result?.type === EResult.SUCCESS && versiones.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Subí un CV en{" "}
              <Link href="/profiles" className="text-primary hover:underline">
                Perfiles CV
              </Link>{" "}
              para poder postularte
            </p>
          )}
          {versiones.length > 0 && (
            <div className="space-y-2">
              <Label htmlFor="postularse-cv">Versión de CV</Label>
              <NativeSelect id="postularse-cv" value={cvVersionId} onChange={(event) => setElegida(event.target.value)}>
                {versiones.map(({ id, name, focus }) => (
                  <option key={id} value={id}>
                    {name} — {focus}
                  </option>
                ))}
              </NativeSelect>
            </div>
          )}
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!cvVersionId || postularse.isPending}>
              Enviar postulación
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
