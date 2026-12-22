"use client";

import { type FormEvent, useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCambiarEstadoVacante } from "@/hooks/use-cambiar-estado-vacante";
import { useDescartarVacante } from "@/hooks/use-descartar-vacante";
import { EResult, type MiPublicacion } from "@/models";
import { diaLocal, sumarDias } from "@/utilities/date.utility";

interface PublicacionDialogProps {
  vacante: MiPublicacion;
  onClose: () => void;
  onDone: (mensaje: string) => void;
}

function textoRamasActivas(cantidad: number): string {
  if (cantidad === 0) return "";

  return cantidad === 1 ? " Hay 1 rama activa que seguirá su curso." : ` Hay ${cantidad} ramas activas que seguirán su curso.`;
}

export function CerrarVacanteDialog({ vacante, onClose, onDone }: PublicacionDialogProps) {
  const cambiarEstado = useCambiarEstadoVacante();
  const [ramasActivas, setRamasActivas] = useState(vacante.ramasActivas);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    setError(null);
    const result = await cambiarEstado.mutateAsync({ accion: "cerrar", id: vacante.id, confirmar: ramasActivas > 0 });

    if (result.type === EResult.SUCCESS) {
      onDone(`Cerraste "${vacante.titulo}"`);
      return;
    }

    // Someone applied after the list was loaded: say so and ask again.
    if (result.value.codigo === "RAMAS_ACTIVAS" && typeof result.value.detalle.ramasActivas === "number") {
      setRamasActivas(result.value.detalle.ramasActivas);
    }

    setError(result.value.getUserMessage());
  };

  return (
    <ConfirmDialog
      title={`Cerrar "${vacante.titulo}"`}
      description={`Una vacante cerrada no puede volver a publicarse.${textoRamasActivas(ramasActivas)}`}
      confirmLabel="Cerrar vacante"
      pending={cambiarEstado.isPending}
      error={error}
      onConfirm={handleConfirm}
      onClose={onClose}
    />
  );
}

export function DescartarVacanteDialog({ vacante, onClose, onDone }: PublicacionDialogProps) {
  const descartar = useDescartarVacante();
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    setError(null);
    const result = await descartar.mutateAsync(vacante.id);

    if (result.type === EResult.SUCCESS) {
      onDone(`Descartaste el borrador "${vacante.titulo}"`);
      return;
    }

    setError(result.value.getUserMessage());
  };

  return (
    <ConfirmDialog
      title={`Descartar "${vacante.titulo}"`}
      description="El borrador se elimina y no puede recuperarse."
      confirmLabel="Descartar borrador"
      pending={descartar.isPending}
      error={error}
      onConfirm={handleConfirm}
      onClose={onClose}
    />
  );
}

export function RenovarVacanteDialog({ vacante, onClose, onDone }: PublicacionDialogProps) {
  const cambiarEstado = useCambiarEstadoVacante();
  const [fecha, setFecha] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    if (!fecha) {
      setError("Ingresá la nueva fecha de vencimiento");
      return;
    }

    setError(null);
    const result = await cambiarEstado.mutateAsync({ accion: "renovar", id: vacante.id, fechaVencimiento: fecha });

    if (result.type === EResult.SUCCESS) {
      onDone(`Renovaste "${vacante.titulo}"`);
      return;
    }

    setError(result.value.getUserMessage());
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{`Renovar "${vacante.titulo}"`}</DialogTitle>
          <DialogDescription>Vuelve a recibir postulaciones hasta la nueva fecha. No se notifica de nuevo a quienes ya recibieron el aviso.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="renovar-fecha">Nueva fecha de vencimiento</Label>
            <Input
              id="renovar-fecha"
              type="date"
              min={diaLocal(sumarDias(new Date(), 1))}
              value={fecha}
              aria-invalid={error !== null}
              aria-describedby={error ? "renovar-error" : undefined}
              onChange={(event) => setFecha(event.target.value)}
            />
            {error && (
              <p id="renovar-error" role="alert" className="text-destructive text-xs">
                {error}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={cambiarEstado.isPending}>
              Renovar vacante
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
