"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import type { z } from "zod";
import { TecnologiasInput } from "@/components/tecnologias-input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { useCoincidencias } from "@/hooks/use-coincidencias";
import { useGuardarSuscripcion } from "@/hooks/use-guardar-suscripcion";
import {
  type ApiError,
  type CriteriosBusqueda,
  EResult,
  type GuardarSuscripcionInput,
  guardarSuscripcionSchema,
  modalidadSchema,
  type SuscripcionItem,
  senioritySchema,
} from "@/models";
import { criteriosDe } from "@/utilities/criterios.utility";

interface AlertaFormProps {
  /** The alert being edited; omitted to create one. */
  alerta?: SuscripcionItem;
  limiteAlcanzado: boolean;
  maximo: number;
  onCancelar: () => void;
  onEditar: (id: string) => void;
  onGuardada: (criterios: CriteriosBusqueda) => void;
}

const cualquiera = { setValueAs: (value: string | null) => value || null };

export function AlertaForm({ alerta, limiteAlcanzado, maximo, onCancelar, onEditar, onGuardada }: AlertaFormProps) {
  const guardar = useGuardarSuscripcion();
  const [error, setError] = useState<ApiError | null>(null);
  const {
    register,
    control,
    watch,
    reset,
    handleSubmit,
    formState: { errors },
  } = useForm<z.input<typeof guardarSuscripcionSchema>, unknown, GuardarSuscripcionInput>({
    resolver: zodResolver(guardarSuscripcionSchema),
    defaultValues: { tecnologias: alerta?.tecnologias ?? [], modalidad: alerta?.modalidad ?? null, seniority: alerta?.seniority ?? null },
  });

  const valores = watch();
  const { data } = useCoincidencias(criteriosDe(valores.tecnologias, valores.modalidad ?? null, valores.seniority ?? null));
  const cantidad = data?.type === EResult.SUCCESS ? data.value.cantidad : undefined;

  const bloqueada = !alerta && limiteAlcanzado;
  const existenteId = error?.codigo === "SUSCRIPCION_DUPLICADA" && typeof error.detalle.suscripcionId === "string" ? error.detalle.suscripcionId : null;

  const onSubmit = handleSubmit(async (input) => {
    setError(null);
    const result = await guardar.mutateAsync({ id: alerta?.id, input });

    if (result.type === EResult.ERROR) {
      setError(result.value);
      return;
    }

    reset();
    onGuardada(criteriosDe(input.tecnologias, input.modalidad, input.seniority));
  });

  return (
    <form onSubmit={onSubmit} noValidate aria-labelledby="alerta-form-titulo" className="space-y-4 rounded-lg border border-border bg-card p-5">
      <h2 id="alerta-form-titulo" className="text-sm font-semibold text-foreground">
        {alerta ? "Editar alerta" : "Nueva alerta"}
      </h2>

      {bloqueada && (
        <p className="rounded-md border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-xs text-amber-500">
          Llegaste al máximo de {maximo} alertas activas. Pausá o editá una de la lista para poder crear otra.
        </p>
      )}

      <div className="space-y-2">
        <Label htmlFor="alerta-tecnologias">Tecnologías * (al menos una)</Label>
        <Controller
          control={control}
          name="tecnologias"
          render={({ field }) => (
            <TecnologiasInput
              id="alerta-tecnologias"
              value={field.value}
              onChange={field.onChange}
              invalid={errors.tecnologias !== undefined}
              describedBy={errors.tecnologias ? "alerta-tecnologias-error" : undefined}
            />
          )}
        />
        {errors.tecnologias && (
          <p id="alerta-tecnologias-error" className="text-destructive text-xs">
            {errors.tecnologias.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="alerta-modalidad">Modalidad</Label>
        <NativeSelect id="alerta-modalidad" {...register("modalidad", cualquiera)}>
          <option value="">Cualquiera</option>
          {modalidadSchema.options.map((modalidad) => (
            <option key={modalidad}>{modalidad}</option>
          ))}
        </NativeSelect>
      </div>

      <div className="space-y-2">
        <Label htmlFor="alerta-seniority">Seniority</Label>
        <NativeSelect id="alerta-seniority" {...register("seniority", cualquiera)}>
          <option value="">Cualquiera</option>
          {senioritySchema.options.map((seniority) => (
            <option key={seniority}>{seniority}</option>
          ))}
        </NativeSelect>
      </div>

      {cantidad !== undefined && (
        <p className="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-xs text-muted-foreground">
          Hoy hay <strong className="text-foreground">{cantidad === 1 ? "1 vacante publicada" : `${cantidad} vacantes publicadas`}</strong>{" "}
          {cantidad === 1 ? "que coincide" : "que coinciden"}. Solo se te notificarán las que se publiquen a partir de ahora.
        </p>
      )}

      {error && (
        <div role="alert" className="space-y-1 text-destructive text-sm">
          <p>{error.getUserMessage()}</p>
          {existenteId && existenteId !== alerta?.id && (
            <button type="button" className="text-primary underline" onClick={() => onEditar(existenteId)}>
              Editar la alerta existente
            </button>
          )}
        </div>
      )}

      <div className="flex gap-2">
        {alerta && (
          <Button type="button" variant="outline" onClick={onCancelar}>
            Cancelar
          </Button>
        )}
        <Button type="submit" className="flex-1" disabled={bloqueada || guardar.isPending}>
          {alerta ? "Guardar cambios" : "Crear alerta"}
        </Button>
      </div>
    </form>
  );
}
