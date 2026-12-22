"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCreateApplication } from "@/hooks/use-create-application";
import { useCvVersions } from "@/hooks/use-cv-versions";
import { type CreateApplicationInput, createApplicationSchema, EResult, estadoInicialSchema } from "@/models";
import { esUtilizable, perfilInicial } from "@/utilities/cv-version.utility";

interface CreateBranchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateBranchDialog({ open, onOpenChange }: CreateBranchDialogProps) {
  const createApplication = useCreateApplication();
  const { data: cvVersions } = useCvVersions();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    control,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<CreateApplicationInput>({
    resolver: zodResolver(createApplicationSchema),
    defaultValues: { status: "Enviado", cvVersionId: "" },
  });

  const versiones = cvVersions?.type === EResult.SUCCESS ? cvVersions.value.filter(esUtilizable) : [];
  const sinVersiones = cvVersions?.type === EResult.SUCCESS && versiones.length === 0;
  const inicialId = perfilInicial(versiones)?.id;

  useEffect(() => {
    if (!open) {
      reset();
      setFormError(null);
    }
  }, [open, reset]);

  // The versions may arrive after the dialog opens; a choice already made is left alone.
  useEffect(() => {
    if (open && inicialId && !getValues("cvVersionId")) {
      setValue("cvVersionId", inicialId);
    }
  }, [open, inicialId, getValues, setValue]);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const result = await createApplication.mutateAsync(values);

    if (result.type === EResult.SUCCESS) {
      onOpenChange(false);
      return;
    }

    setFormError(result.value.getUserMessage());
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nueva rama</DialogTitle>
          <DialogDescription>Registra un nuevo proceso de postulación.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="branch-company">Empresa</Label>
            <Input id="branch-company" type="text" placeholder="Acme Corp" {...register("company")} />
            {errors.company && <p className="text-destructive text-xs">{errors.company.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="branch-role">Rol</Label>
            <Input id="branch-role" type="text" placeholder="Frontend Engineer" {...register("role")} />
            {errors.role && <p className="text-destructive text-xs">{errors.role.message}</p>}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="branch-status">Estado</Label>
              <Controller
                control={control}
                name="status"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="branch-status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {estadoInicialSchema.options.map((status) => (
                        <SelectItem key={status} value={status}>
                          {status}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.status && <p className="text-destructive text-xs">{errors.status.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="branch-applied-date">Fecha de postulación</Label>
              <Input id="branch-applied-date" type="date" {...register("appliedDate")} />
              {errors.appliedDate && <p className="text-destructive text-xs">{errors.appliedDate.message}</p>}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="branch-cv-version">Versión de CV</Label>
            {!cvVersions && <p className="text-muted-foreground text-sm">Cargando versiones de CV…</p>}
            {cvVersions?.type === EResult.ERROR && <p className="text-destructive text-sm">{cvVersions.value.getUserMessage()}</p>}
            {sinVersiones && (
              <p className="text-muted-foreground text-sm">
                Subí un CV en{" "}
                <Link href="/profiles" className="text-primary hover:underline">
                  Perfiles CV
                </Link>{" "}
                para poder postularte
              </p>
            )}
            {versiones.length > 0 && (
              <Controller
                control={control}
                name="cvVersionId"
                render={({ field }) => (
                  <NativeSelect id="branch-cv-version" {...field}>
                    {versiones.map(({ id, name, focus }) => (
                      <option key={id} value={id}>
                        {name} — {focus}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              />
            )}
            {errors.cvVersionId && <p className="text-destructive text-xs">{errors.cvVersionId.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="branch-tech-stack">Stack (separado por coma)</Label>
            <Input
              id="branch-tech-stack"
              type="text"
              placeholder="react, typescript, node"
              {...register("techStack", {
                setValueAs: (value: unknown): string[] => {
                  if (Array.isArray(value)) return value as string[];
                  return String(value ?? "")
                    .split(",")
                    .map((tech) => tech.trim())
                    .filter(Boolean);
                },
              })}
            />
            {errors.techStack && <p className="text-destructive text-xs">{errors.techStack.message}</p>}
          </div>
          {formError && (
            <p className="text-destructive text-sm" role="alert">
              {formError}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={versiones.length === 0 || createApplication.isPending}>
              {createApplication.isPending ? "Creando…" : "Crear rama"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
