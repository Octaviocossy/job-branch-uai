"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCreateCvVersion } from "@/hooks/use-create-cv-version";
import { useUpdateCvVersion } from "@/hooks/use-update-cv-version";
import { type CreateCvVersionRequest, type CvVersion, createCvVersionRequestSchema, EResult, type UpdateCvVersionInput } from "@/models";

interface CvVersionDialogProps {
  /** The version to edit; without one the dialog creates a version. */
  version?: CvVersion;
  onClose: () => void;
}

const SOLO_LECTURA = "read-only:cursor-not-allowed read-only:opacity-60";

export function CvVersionDialog({ version, onClose }: CvVersionDialogProps) {
  const createCvVersion = useCreateCvVersion();
  const updateCvVersion = useUpdateCvVersion();
  const [formError, setFormError] = useState<string | null>(null);
  // Its branches read the name and the letter live, so from the first Application both stay as they were sent (RF07).
  const enUso = version !== undefined && version.rendimiento.applications > 0;
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateCvVersionRequest>({
    resolver: zodResolver(createCvVersionRequestSchema),
    defaultValues: version && { name: version.name, focus: version.focus, tags: version.tags, cartaPresentacion: version.cartaPresentacion ?? undefined },
  });
  const pending = createCvVersion.isPending || updateCvVersion.isPending;

  /** Null when an edit changes nothing, so there is nothing to send. */
  const guardar = async (values: CreateCvVersionRequest) => {
    if (!version) {
      return createCvVersion.mutateAsync(values);
    }

    const input = cambios(version, values);

    return Object.keys(input).length > 0 ? updateCvVersion.mutateAsync({ id: version.id, input }) : null;
  };

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const result = await guardar(values);

    if (result?.type === EResult.ERROR) {
      setFormError(result.value.getUserMessage());
      return;
    }

    onClose();
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{version ? "Editar versión de CV" : "Nueva versión de CV"}</DialogTitle>
          <DialogDescription>{version ? "Cambiá los datos de esta versión de tu perfil." : "Crea una nueva versión de tu perfil para postular a nuevas ramas."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {enUso && <p className="text-muted-foreground text-xs">Ya se usó en una postulación: para cambiarlos, creá una versión nueva.</p>}
          <div className="space-y-2">
            <Label htmlFor="cv-version-name">Nombre</Label>
            <Input
              id="cv-version-name"
              type="text"
              placeholder="v4.0 — Backend Focused"
              readOnly={enUso}
              className={SOLO_LECTURA}
              {...register("name", { setValueAs: (value: string) => value.trim() })}
            />
            {errors.name && <p className="text-destructive text-xs">{errors.name.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="cv-version-focus">Foco</Label>
            <Input id="cv-version-focus" type="text" placeholder="Backend" {...register("focus", { setValueAs: (value: string) => value.trim() })} />
            {errors.focus && <p className="text-destructive text-xs">{errors.focus.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="cv-version-tags">Tags (separados por coma)</Label>
            <Input id="cv-version-tags" type="text" placeholder="backend, node, postgres" {...register("tags", { setValueAs: aTags })} />
            {errors.tags && <p className="text-destructive text-xs">{errors.tags.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="cv-version-carta">Carta de presentación (opcional)</Label>
            <Textarea
              id="cv-version-carta"
              rows={6}
              readOnly={enUso}
              className={SOLO_LECTURA}
              aria-invalid={Boolean(errors.cartaPresentacion)}
              {...register("cartaPresentacion", { setValueAs: (value: string | undefined) => value?.trim() || undefined })}
            />
            {errors.cartaPresentacion && <p className="text-destructive text-xs">{errors.cartaPresentacion.message}</p>}
          </div>
          {formError && (
            <p className="text-destructive text-sm" role="alert">
              {formError}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              {version ? (pending ? "Guardando…" : "Guardar cambios") : pending ? "Creando…" : "Crear versión"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** The form holds the text of the input, except the tags of an edit, which arrive as the array of the version. */
function aTags(value: string | string[] | undefined): string[] | undefined {
  const tags = (Array.isArray(value) ? value : (value ?? "").split(",")).map((tag) => tag.trim()).filter(Boolean);

  return tags.length > 0 ? tags : undefined;
}

/** The fields of an edit that differ from the stored version; a null letter removes it. */
function cambios(version: CvVersion, { name, focus, tags = [], cartaPresentacion }: CreateCvVersionRequest): UpdateCvVersionInput {
  const carta = cartaPresentacion ?? null;

  return {
    ...(name !== version.name && { name }),
    ...(focus !== version.focus && { focus }),
    ...(tags.join(",") !== version.tags.join(",") && { tags }),
    ...(carta !== version.cartaPresentacion && { cartaPresentacion: carta }),
  };
}
