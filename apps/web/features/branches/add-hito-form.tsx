"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { useAddHito } from "@/hooks/use-add-hito";
import { usePermissions } from "@/hooks/use-permissions";
import { type Application, type ApplicationStatus, type CreateHitoInput, createHitoSchema, EResult, hitoTipoRegistrableSchema } from "@/models";
import { diaLocal } from "@/utilities/date.utility";

const TERMINAL_STATUSES: ApplicationStatus[] = ["Oferta", "Rechazado"];

/** On a published branch the text of a Hito never reaches the other party. */
export const AVISO_TEXTO_PRIVADO = "Solo lo ves vos y quien quede a cargo del proceso; el candidato no.";

/** The toggle that opens the form, offered only to whoever works on an open branch. */
export function AddHitoForm({ app }: { app: Application }) {
  const [open, setOpen] = useState(false);
  const { canDo } = usePermissions();

  if (app.archived || TERMINAL_STATUSES.includes(app.status) || !app.puedeGestionar || !canDo("addHito")) {
    return null;
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-2 text-primary text-xs transition-colors hover:text-primary/80">
        + Agregar hito
      </button>
    );
  }

  return <CamposDelHito app={app} onClose={() => setOpen(false)} />;
}

function CamposDelHito({ app, onClose }: { app: Application; onClose: () => void }) {
  const addHito = useAddHito();
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({ resolver: zodResolver(createHitoSchema), defaultValues: { tipo: "RRHH" as const, date: diaLocal(new Date()) } });
  const esRechazo = watch("tipo") === "Candidato Rechazado";

  const registrar = (input: CreateHitoInput) => {
    addHito.mutate(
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
    <form onSubmit={handleSubmit(registrar)} className="mt-3 space-y-3 border-border/50 border-t pt-3" noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="hito-tipo">Tipo de evento</Label>
          <NativeSelect id="hito-tipo" {...register("tipo")}>
            {hitoTipoRegistrableSchema.options.map((tipo) => (
              <option key={tipo} value={tipo}>
                {tipo}
              </option>
            ))}
          </NativeSelect>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="hito-fecha">Fecha de ejecución</Label>
          <Input id="hito-fecha" type="date" aria-invalid={Boolean(errors.date)} {...register("date")} />
          {errors.date && <p className="text-destructive text-xs">{errors.date.message}</p>}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="hito-observaciones">{esRechazo ? "Observaciones (obligatorias)" : "Observaciones"}</Label>
        {/* An empty box is no observation at all, not an empty one. */}
        <Textarea
          id="hito-observaciones"
          rows={3}
          aria-invalid={Boolean(errors.observaciones)}
          {...register("observaciones", { setValueAs: (value?: string) => value?.trim() || undefined })}
        />
        {errors.observaciones && <p className="text-destructive text-xs">{errors.observaciones.message}</p>}
        {app.responsable && <p className="text-muted-foreground text-xs">{AVISO_TEXTO_PRIVADO}</p>}
      </div>

      {addHito.data?.type === EResult.ERROR && (
        <p role="alert" className="text-destructive text-xs">
          {addHito.data.value.getUserMessage()}
        </p>
      )}

      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" disabled={addHito.isPending}>
          {addHito.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          Registrar hito
        </Button>

        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
