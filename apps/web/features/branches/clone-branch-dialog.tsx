"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { useCloneApplication } from "@/hooks/use-clone-application";
import { useMisPublicaciones } from "@/hooks/use-mis-publicaciones";
import { type Application, type CloneApplicationInput, cloneApplicationSchema, EResult } from "@/models";

const externaSchema = cloneApplicationSchema.options[1];

interface CloneBranchDialogProps {
  app: Application;
  onClose: () => void;
}

/** Asks where the copy goes: a published branch to another published vacancy, an external one to another posting. */
export function CloneBranchDialog({ app, onClose }: CloneBranchDialogProps) {
  const router = useRouter();
  const clone = useCloneApplication();
  const [error, setError] = useState<string | null>(null);

  const clonar = async (destino: CloneApplicationInput) => {
    setError(null);
    const result = await clone.mutateAsync({ id: app.id, destino });

    if (result.type === EResult.SUCCESS) {
      onClose();
      router.push(`/branches/${result.value.id}`);
      return;
    }

    setError(result.value.getUserMessage());
  };

  const destinoProps = { error, pending: clone.isPending, onCancel: onClose, onClone: clonar };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Clonar rama</DialogTitle>
          <DialogDescription>
            Abre un proceso nuevo desde {app.role} · {app.company} con el mismo CV, sin copiar notas, salario ni hitos.
          </DialogDescription>
        </DialogHeader>
        {app.responsable ? <DestinoPublicada vacanteActual={app.vacanteId} {...destinoProps} /> : <DestinoExterna {...destinoProps} />}
      </DialogContent>
    </Dialog>
  );
}

interface DestinoProps {
  error: string | null;
  pending: boolean;
  onCancel: () => void;
  onClone: (destino: CloneApplicationInput) => void;
}

/** Mounted only on a published branch: the caller is then the Recruiter, the only one who may list their vacancies. */
function DestinoPublicada({ vacanteActual, onClone, ...pie }: DestinoProps & { vacanteActual: string }) {
  const { data: result } = useMisPublicaciones();
  const [vacanteId, setVacanteId] = useState("");

  const vacantes = result?.type === EResult.SUCCESS ? result.value.items.filter(({ id, estado }) => estado === "Publicada" && id !== vacanteActual) : [];

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onClone({ destino: "publicada", vacanteId });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {!result && <p className="text-muted-foreground text-sm">Cargando tus vacantes…</p>}
      {result?.type === EResult.ERROR && <p className="text-destructive text-sm">{result.value.getUserMessage()}</p>}
      {result?.type === EResult.SUCCESS && vacantes.length === 0 && <p className="text-muted-foreground text-sm">No tenés otra vacante publicada a la que clonar esta rama.</p>}
      {vacantes.length > 0 && (
        <div className="space-y-2">
          <Label htmlFor="clone-vacante">Vacante de destino</Label>
          <NativeSelect id="clone-vacante" value={vacanteId} onChange={(event) => setVacanteId(event.target.value)}>
            <option value="" disabled>
              Elegí una vacante
            </option>
            {vacantes.map(({ id, titulo, empresa }) => (
              <option key={id} value={id}>
                {titulo} — {empresa}
              </option>
            ))}
          </NativeSelect>
        </div>
      )}
      <Pie {...pie} disabled={!vacanteId} />
    </form>
  );
}

function DestinoExterna({ onClone, ...pie }: DestinoProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(externaSchema), defaultValues: { destino: "externa" as const, company: "", role: "" } });

  return (
    <form onSubmit={handleSubmit(onClone)} className="space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="clone-company">Empresa</Label>
        <Input id="clone-company" type="text" placeholder="Acme Corp" {...register("company")} />
        {errors.company && <p className="text-destructive text-xs">{errors.company.message}</p>}
      </div>
      <div className="space-y-2">
        <Label htmlFor="clone-role">Rol</Label>
        <Input id="clone-role" type="text" placeholder="Frontend Engineer" {...register("role")} />
        {errors.role && <p className="text-destructive text-xs">{errors.role.message}</p>}
      </div>
      <Pie {...pie} />
    </form>
  );
}

function Pie({ error, pending, disabled, onCancel }: Omit<DestinoProps, "onClone"> & { disabled?: boolean }) {
  return (
    <>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={disabled || pending}>
          {pending ? "Clonando…" : "Crear copia"}
        </Button>
      </DialogFooter>
    </>
  );
}
