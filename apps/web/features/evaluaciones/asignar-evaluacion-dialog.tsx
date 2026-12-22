"use client";

import { type FormEvent, useState } from "react";
import { TecnologiaChip } from "@/components/tecnologia-chip";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { useAsignarEvaluacion } from "@/hooks/use-asignar-evaluacion";
import { usePlantillasCompatibles } from "@/hooks/use-plantillas-compatibles";
import { type Application, EResult } from "@/models";

interface AsignarEvaluacionDialogProps {
  app: Application;
  onClose: () => void;
}

/** RF22: an active template compatible with the vacancy, and until when it can be delivered. */
export function AsignarEvaluacionDialog({ app, onClose }: AsignarEvaluacionDialogProps) {
  const { data: result } = usePlantillasCompatibles(app.id);
  const asignar = useAsignarEvaluacion();
  const [plantillaId, setPlantillaId] = useState("");
  const [fechaLimite, setFechaLimite] = useState("");

  const plantillas = result?.type === EResult.SUCCESS ? result.value : [];
  const elegida = plantillas.find((plantilla) => plantilla.id === plantillaId);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    asignar.mutate(
      // The field holds a local time with no zone; the API takes an instant.
      { ramaId: app.id, plantillaId, fechaLimite: new Date(fechaLimite).toISOString() },
      {
        onSuccess: (respuesta) => {
          if (respuesta.type === EResult.SUCCESS) {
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
          <DialogTitle>Asignar evaluación técnica</DialogTitle>
          <DialogDescription>
            {app.role} · {app.company}
          </DialogDescription>
        </DialogHeader>

        {!result && <p className="text-muted-foreground text-sm">Cargando plantillas…</p>}

        {result?.type === EResult.ERROR && (
          <p role="alert" className="text-destructive text-sm">
            {result.value.getUserMessage()}
          </p>
        )}

        {result?.type === EResult.SUCCESS && plantillas.length === 0 && (
          <p className="text-muted-foreground text-sm">Ninguna plantilla activa comparte tecnologías con esta vacante.</p>
        )}

        {plantillas.length > 0 && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="asignar-plantilla">Plantilla</Label>
              <NativeSelect id="asignar-plantilla" required value={plantillaId} onChange={(event) => setPlantillaId(event.target.value)}>
                <option value="">Elegí una plantilla</option>
                {plantillas.map(({ id, titulo, version }) => (
                  <option key={id} value={id}>
                    {titulo} · v{version}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-2">
              <Label htmlFor="asignar-fecha-limite">Fecha límite de entrega</Label>
              <Input id="asignar-fecha-limite" type="datetime-local" required value={fechaLimite} onChange={(event) => setFechaLimite(event.target.value)} />
            </div>

            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-muted-foreground text-xs">Postulante</dt>
                <dd className="wrap-break-word text-foreground">{app.postulante.nombre}</dd>
              </div>
              {elegida && (
                <>
                  <div>
                    <dt className="text-muted-foreground text-xs">Duración</dt>
                    <dd className="text-foreground">{elegida.duracionMinutos} min</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs">Tecnologías</dt>
                    <dd className="flex flex-wrap gap-1">
                      {elegida.tecnologias.map((tecnologia) => (
                        <TecnologiaChip key={tecnologia}>{tecnologia}</TecnologiaChip>
                      ))}
                    </dd>
                  </div>
                </>
              )}
            </dl>

            <p className="text-muted-foreground text-xs">Se registrará un hito en la rama y se avisará al postulante. La asignación no se puede cancelar ni cambiar.</p>

            {asignar.data?.type === EResult.ERROR && (
              <p role="alert" className="text-destructive text-sm">
                {asignar.data.value.getUserMessage()}
              </p>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>
                Cancelar
              </Button>
              <Button type="submit" disabled={asignar.isPending}>
                {asignar.isPending ? "Asignando…" : "Confirmar y asignar"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
